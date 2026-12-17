import re
import threading
from typing import Optional
import jieba
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.chunker import ChunkRecord, build_drug_chunks
from app.schemas import ChunkItem, DrugDocument

DOSAGE_FORM_SUFFIXES = (
    "肠溶胶囊",
    "缓释胶囊",
    "软胶囊",
    "肠溶片",
    "缓释片",
    "分散片",
    "咀嚼片",
    "口腔崩解片",
    "口服溶液",
    "口服液",
    "注射液",
    "注射剂",
    "滴眼液",
    "气雾剂",
    "喷雾剂",
    "胶囊",
    "颗粒",
    "糖浆",
    "软膏",
    "乳膏",
    "片",
    "散",
    "丸",
)

SECTION_INTENT_RULES: list[tuple[tuple[str, ...], tuple[str, ...]]] = [
    (("怎么吃", "服用", "用法", "用量", "剂量", "每次", "一天几次", "饭前", "饭后", "疗程", "几粒", "几片", "多少毫升"), ("dosage_usage",)),
    (("禁忌", "不能吃", "禁用", "孕妇", "怀孕", "哺乳", "喝酒", "饮酒", "肝功能", "肾功能", "过敏", "儿童能用", "禁忌症"), ("contraindications", "precautions")),
    (("副作用", "不良反应", "恶心", "呕吐", "头晕", "皮疹", "嗜睡", "胃痛", "腹泻", "反应"), ("adverse_reactions", "precautions")),
    (("一起吃", "合用", "联用", "同时吃", "相互作用", "冲突", "配伍"), ("interactions", "contraindications")),
    (("注意", "监测", "开车", "驾驶", "停药", "多久", "空腹"), ("precautions", "dosage_usage")),
    (("治什么", "作用", "主治", "适应症", "症状", "发烧", "发热", "头痛", "咳嗽", "咳痰", "拉肚子", "胃酸", "高血压", "降糖", "抗过敏", "炎症"), ("indications", "basic_info")),
    (("保存", "贮藏", "储存", "冰箱", "阴凉"), ("storage",)),
]


def extract_core_drug_name(name: str) -> str:
    """剥离常见剂型后缀以提取药品核心通用名，便于精准识别与交叉风险比对。"""
    text = (name or "").strip()
    if not text:
        return ""
    for prefix in ("盐酸", "苯磺酸", "氢溴酸", "马来酸", "琥珀酸", "硫酸"):
        if text.startswith(prefix) and len(text) > len(prefix) + 2:
            text = text[len(prefix):]
            break
    for suffix in DOSAGE_FORM_SUFFIXES:
        if text.endswith(suffix) and len(text) > len(suffix) + 1:
            text = text[: -len(suffix)]
            break
    return text.strip()


def normalize_token_terms(drug: DrugDocument) -> list[str]:
    """收集药品通用名、核心名、商品名及别名，用于注册分词词典与精确匹配。"""
    terms: list[str] = []
    for raw in [drug.generic_name, drug.brand_name or ""]:
        val = raw.strip()
        if val:
            terms.append(val)
            core = extract_core_drug_name(val)
            if core and len(core) >= 2:
                terms.append(core)
    if drug.aliases:
        for item in re.split(r"[,，、；;\s]+", drug.aliases):
            val = item.strip()
            if len(val) >= 2:
                terms.append(val)
    seen: set[str] = set()
    unique_terms: list[str] = []
    for t in terms:
        low = t.lower()
        if low not in seen:
            seen.add(low)
            unique_terms.append(t)
    return unique_terms


class HybridVectorStore:
    """基于 jieba 词向量与字符 n-gram TF-IDF 余弦相似度的轻量混合向量检索引擎。"""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._drugs: dict[int, DrugDocument] = {}
        self._drug_terms: dict[int, list[str]] = {}
        self._chunks: list[ChunkRecord] = []
        self._word_vectorizer: Optional[TfidfVectorizer] = None
        self._char_vectorizer: Optional[TfidfVectorizer] = None
        self._word_matrix = None
        self._char_matrix = None

    @staticmethod
    def _jieba_tokenize(text: str) -> list[str]:
        tokens = [t.strip().lower() for t in jieba.lcut(text or "") if t.strip()]
        return [t for t in tokens if len(t) > 1 or re.match(r"[\u4e00-\u9fa5a-zA-Z0-9]", t)]

    def sync_all(self, drugs: list[DrugDocument]) -> dict:
        with self._lock:
            self._drugs = {d.id: d for d in drugs}
            self._rebuild_index()
            return self.stats()

    def upsert_drug(self, drug: DrugDocument) -> dict:
        with self._lock:
            self._drugs[drug.id] = drug
            self._rebuild_index()
            return self.stats()

    def delete_drug(self, drug_id: int) -> dict:
        with self._lock:
            self._drugs.pop(drug_id, None)
            self._rebuild_index()
            return self.stats()

    def get_drug(self, drug_id: int) -> Optional[DrugDocument]:
        with self._lock:
            return self._drugs.get(drug_id)

    def get_all_drugs(self) -> list[DrugDocument]:
        with self._lock:
            return list(self._drugs.values())

    def get_drug_chunks(self, drug_id: int) -> list[ChunkItem]:
        with self._lock:
            return [
                ChunkItem(
                    chunk_id=c.chunk_id,
                    drug_id=c.drug_id,
                    drug_name=c.drug_name,
                    brand_name=c.brand_name,
                    category_name=c.category_name,
                    version_no=c.version_no,
                    section_key=c.section_key,
                    section_label=c.section_label,
                    content=c.content,
                    score=1.0,
                )
                for c in self._chunks
                if c.drug_id == drug_id
            ]

    def stats(self) -> dict:
        with self._lock:
            return {
                "drug_count": len(self._drugs),
                "chunk_count": len(self._chunks),
            }

    def _rebuild_index(self) -> None:
        self._chunks = []
        self._drug_terms = {}
        for drug in self._drugs.values():
            terms = normalize_token_terms(drug)
            self._drug_terms[drug.id] = terms
            for term in terms:
                if len(term) >= 2:
                    jieba.add_word(term, freq=50000)
            self._chunks.extend(build_drug_chunks(drug))

        if not self._chunks:
            self._word_vectorizer = None
            self._char_vectorizer = None
            self._word_matrix = None
            self._char_matrix = None
            return

        corpus = [c.search_text for c in self._chunks]
        self._word_vectorizer = TfidfVectorizer(
            tokenizer=self._jieba_tokenize,
            token_pattern=None,
            lowercase=True,
            ngram_range=(1, 2),
        )
        self._char_vectorizer = TfidfVectorizer(
            analyzer="char",
            lowercase=True,
            ngram_range=(2, 3),
        )
        self._word_matrix = self._word_vectorizer.fit_transform(corpus)
        self._char_matrix = self._char_vectorizer.fit_transform(corpus)

    def find_explicit_drug_ids(self, query: str) -> list[int]:
        """识别问句中直接提及的已知药品（通用名、核心名、商品名或别名中的药名）。"""
        q_low = (query or "").lower()
        hits: list[tuple[int, int]] = []
        with self._lock:
            for drug_id, drug in self._drugs.items():
                candidates = [
                    drug.generic_name,
                    extract_core_drug_name(drug.generic_name),
                    drug.brand_name or "",
                ]
                if drug.aliases:
                    for al in re.split(r"[,，、；;\s]+", drug.aliases):
                        al = al.strip()
                        if len(al) >= 2 and any(
                            k in al for k in ("药", "素", "芬", "胺", "平", "洛", "散", "片", "坦", "胍", "沙", "林")
                        ):
                            candidates.append(al)
                best_len = 0
                for term in candidates:
                    t = term.strip().lower()
                    if len(t) >= 2 and t in q_low:
                        best_len = max(best_len, len(t))
                if best_len > 0:
                    hits.append((drug_id, best_len))
        hits.sort(key=lambda x: x[1], reverse=True)
        return [d_id for d_id, _ in hits]

    @staticmethod
    def _detect_target_sections(query: str, search_mode: str) -> set[str]:
        targets: set[str] = set()
        for keywords, sections in SECTION_INTENT_RULES:
            if any(k in query for k in keywords):
                targets.update(sections)
        if search_mode == "SYMPTOM":
            targets.add("indications")
        elif search_mode == "DRUG" and not targets:
            targets.update({"basic_info", "indications", "dosage_usage", "contraindications"})
        return targets

    def search(
        self,
        query: str,
        top_k: int = 6,
        search_mode: str = "AUTO",
        focus_drug_id: Optional[int] = None,
    ) -> tuple[list[ChunkItem], list[int], float]:
        """执行混合向量检索，返回 (命中片段列表, 显式命中药品ID列表, 最高原始向量分)。"""
        with self._lock:
            if not self._chunks or self._word_vectorizer is None or self._char_vectorizer is None:
                return [], [], 0.0

            q_word = self._word_vectorizer.transform([query])
            q_char = self._char_vectorizer.transform([query])

            word_sims = cosine_similarity(q_word, self._word_matrix).flatten()
            char_sims = cosine_similarity(q_char, self._char_matrix).flatten()
            base_scores = 0.55 * word_sims + 0.45 * char_sims

            explicit_ids = self.find_explicit_drug_ids(query)
            if focus_drug_id and focus_drug_id in self._drugs and focus_drug_id not in explicit_ids:
                explicit_ids.insert(0, focus_drug_id)

            target_sections = self._detect_target_sections(query, search_mode)
            ranked: list[tuple[float, float, ChunkRecord]] = []

            for idx, chunk in enumerate(self._chunks):
                raw_score = float(base_scores[idx])
                adjusted = raw_score

                if focus_drug_id is not None and chunk.drug_id == focus_drug_id:
                    adjusted += 0.45
                elif chunk.drug_id in explicit_ids:
                    adjusted += 0.35 if search_mode == "DRUG" else 0.25

                if chunk.section_key in target_sections:
                    adjusted += 0.09

                if search_mode == "SYMPTOM" and chunk.section_key == "indications":
                    adjusted += 0.08

                ranked.append((adjusted, raw_score, chunk))

            ranked.sort(key=lambda item: item[0], reverse=True)

            if explicit_ids:
                relevant_pool = [r for r in ranked if r[2].drug_id in explicit_ids]
                max_raw = max((r[1] for r in relevant_pool), default=float(np.max(base_scores)))
                # 即使问句很短只输入药名，只要显式命中药品，保证返回最核心片段
                max_raw = max(max_raw, 0.48)
                selected = relevant_pool[:top_k]
            else:
                max_raw = float(np.max(base_scores)) if len(base_scores) > 0 else 0.0
                selected = [r for r in ranked if r[1] > 0.02][:top_k]

            results = [
                ChunkItem(
                    chunk_id=r[2].chunk_id,
                    drug_id=r[2].drug_id,
                    drug_name=r[2].drug_name,
                    brand_name=r[2].brand_name,
                    category_name=r[2].category_name,
                    version_no=r[2].version_no,
                    section_key=r[2].section_key,
                    section_label=r[2].section_label,
                    content=r[2].content,
                    score=round(min(0.99, max(r[1], r[0] if explicit_ids else r[1])), 4),
                )
                for r in selected
            ]
            return results, explicit_ids, round(max_raw, 4)
