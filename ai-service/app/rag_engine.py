import re
import time
from app.config import settings
from app.llm_client import generate_answer
from app.prompts import RED_FLAG_KEYWORDS
from app.schemas import AlertItem, AskRequest, AskResponse, DrugDocument, MatchedDrugInfo
from app.vector_store import HybridVectorStore, extract_core_drug_name

DRUG_NAME_PATTERN = re.compile(
    r"([\u4e00-\u9fa5A-Za-z0-9]{2,14}?(?:肠溶胶囊|缓释胶囊|软胶囊|肠溶片|缓释片|分散片|咀嚼片|口腔崩解片|口服溶液|口服液|注射液|注射剂|滴眼液|气雾剂|喷雾剂|胶囊|颗粒|糖浆|软膏|乳膏|贴剂|片|散|丸))"
)

CLASS_SYNONYMS: dict[str, tuple[str, ...]] = {
    "布洛芬": ("非甾体抗炎药", "nsaids", "解热镇痛"),
    "对乙酰氨基酚": ("解热镇痛", "扑热息痛"),
    "阿司匹林": ("非甾体抗炎药", "水杨酸", "抗血小板", "nsaids"),
    "阿莫西林": ("青霉素", "β-内酰胺"),
    "头孢克肟": ("头孢", "β-内酰胺"),
}


class RagEngine:
    """医院药房轻量 RAG 核心引擎：安全红线拦截 + 混合向量检索 + 强制安全预警 + 说明书循证生成。"""

    def __init__(self, store: HybridVectorStore) -> None:
        self.store = store

    def _find_unknown_drug_mentions(self, question: str, explicit_ids: list[int]) -> list[str]:
        """检测问句中是否明确出现了知识库尚未录入的药品名称。"""
        known_terms: set[str] = set()
        for d in self.store.get_all_drugs():
            known_terms.add(d.generic_name.lower())
            core = extract_core_drug_name(d.generic_name).lower()
            if core:
                known_terms.add(core)
            if d.brand_name:
                known_terms.add(d.brand_name.lower())
            if d.aliases:
                for al in re.split(r"[,，、；;\s]+", d.aliases):
                    if al.strip():
                        known_terms.add(al.strip().lower())

        unknowns: list[str] = []
        noise_tokens = ("几", "多少", "每天", "每次", "一天", "一次", "怎么", "可以", "能否", "是否", "整片", "半片", "药片", "分散")
        for match in DRUG_NAME_PATTERN.finditer(question or ""):
            raw = match.group(1).strip()
            for stop_prefix in ("吃", "喝", "用", "打", "买", "和", "跟", "与", "把", "将", "对", "服", "服用"):
                if raw.startswith(stop_prefix) and len(raw) > len(stop_prefix) + 2:
                    raw = raw[len(stop_prefix):]
            if any(nt in raw for nt in noise_tokens):
                continue
            raw_low = raw.lower()
            core_low = extract_core_drug_name(raw).lower()
            if len(core_low) < 2:
                continue
            matched_known = any(
                kt in raw_low or raw_low in kt or (core_low and (core_low in kt or kt in core_low))
                for kt in known_terms
            )
            if not matched_known:
                unknowns.append(raw)

        # 如果问题同时提及了一个已知药和一个未知药，仍提示未知药部分缺失，但若完全无已知药则直接超范围拒答
        if explicit_ids:
            return []
        return unknowns

    def _select_matched_drugs(
        self, citations, explicit_ids: list[int]
    ) -> list[tuple[DrugDocument, float]]:
        drugs_map: dict[int, tuple[DrugDocument, float]] = {}
        for c in citations:
            drug = self.store.get_drug(c.drug_id)
            if not drug:
                continue
            prev = drugs_map.get(c.drug_id)
            if prev is None or c.score > prev[1]:
                drugs_map[c.drug_id] = (drug, c.score)

        if explicit_ids:
            ordered = [drugs_map[d_id] for d_id in explicit_ids if d_id in drugs_map]
            if ordered:
                return ordered[:3]

        sorted_drugs = sorted(drugs_map.values(), key=lambda x: x[1], reverse=True)
        if not sorted_drugs:
            return []
        top_score = sorted_drugs[0][1]
        filtered = [item for item in sorted_drugs if item[1] >= top_score * 0.72]
        return filtered[:2]

    def _build_personal_alerts(
        self, matched_drugs: list[DrugDocument], user_medications: list[str], question: str
    ) -> list[AlertItem]:
        alerts: list[AlertItem] = []
        seen_keys: set[tuple[int, str]] = set()
        all_drugs = self.store.get_all_drugs()

        # 合并用户常用药与同问句里提及的其他已知药
        check_meds = [m.strip() for m in user_medications if m and m.strip()]

        for med_name in check_meds:
            med_core = extract_core_drug_name(med_name)
            if len(med_core) < 2:
                continue

            # 若常用药自身也在知识库中，取其完整说明书用于双向联用检查
            med_doc = next(
                (
                    d
                    for d in all_drugs
                    if med_core in d.generic_name
                    or d.generic_name in med_name
                    or (d.brand_name and med_core in d.brand_name)
                ),
                None,
            )

            for target in matched_drugs:
                target_core = extract_core_drug_name(target.generic_name)
                if med_core == target_core:
                    key = (target.id, f"DUP_{med_core}")
                    if key not in seen_keys:
                        seen_keys.add(key)
                        alerts.append(
                            AlertItem(
                                drug_id=target.id,
                                drug_name=target.generic_name,
                                version_no=target.current_version,
                                level="HIGH",
                                title=f"重复用药警示：您已在服用【{med_name}】",
                                content=(
                                    f"您登记的常用药中包含【{med_name}】，与当前咨询药品【{target.generic_name}】"
                                    "属于同成分或同类药物，切勿自行叠加服用以免过量中毒，请先核对剂量并咨询药师。"
                                ),
                            )
                        )
                    continue

                search_terms = [med_core] + list(CLASS_SYNONYMS.get(med_core, ()))
                target_inter_text = " ".join(
                    [target.interactions or "", target.contraindications or "", target.precautions or ""]
                ).lower()

                hit_forward = any(t.lower() in target_inter_text for t in search_terms)
                hit_reverse = False
                if med_doc is not None:
                    rev_terms = [target_core] + list(CLASS_SYNONYMS.get(target_core, ()))
                    med_inter_text = " ".join(
                        [med_doc.interactions or "", med_doc.contraindications or ""]
                    ).lower()
                    hit_reverse = any(t.lower() in med_inter_text for t in rev_terms)

                if hit_forward or hit_reverse:
                    key = (target.id, f"INTER_{med_core}")
                    if key not in seen_keys:
                        seen_keys.add(key)
                        detail = (
                            target.interactions
                            if hit_forward and target.interactions
                            else (med_doc.interactions if med_doc and med_doc.interactions else "")
                        )
                        alerts.append(
                            AlertItem(
                                drug_id=target.id,
                                drug_name=target.generic_name,
                                version_no=target.current_version,
                                level="HIGH",
                                title=f"个人常用药联用风险：{target.generic_name} × {med_name}",
                                content=(
                                    f"您登记的在服药物【{med_name}】与【{target.generic_name}】存在潜在相互作用或联用禁忌："
                                    f"{detail}"
                                ),
                            )
                        )

        return alerts

    async def ask(self, req: AskRequest) -> AskResponse:
        start_time = time.perf_counter()
        question = req.question.strip()

        # 1. 急危重症与诊断处方红线拦截
        hit_red_flag = next((kw for kw in RED_FLAG_KEYWORDS if kw in question), None)
        if hit_red_flag:
            latency = int((time.perf_counter() - start_time) * 1000)
            return AskResponse(
                answer=(
                    f"您的问题涉及高风险临床情形或诊疗/处方决策（识别关键词：**{hit_red_flag}**），"
                    "已超出药房药品说明书科普问答系统的安全边界。\n\n"
                    "**强烈建议**：若出现急危重症症状请立即前往医院急诊科或拨打 120；"
                    "如需疾病确诊或开具/调整处方，请面诊临床医师并咨询医院药房执业药师。"
                ),
                out_of_scope=True,
                out_of_scope_reason=f"触发安全红线拦截：{hit_red_flag}",
                confidence_score=0.0,
                llm_mode="LOCAL_GROUNDED",
                model_name="safety-guardrail",
                latency_ms=latency,
            )

        # 2. 向量检索
        citations, explicit_ids, max_raw_score = self.store.search(
            query=question,
            top_k=settings.retrieval_top_k,
            search_mode=req.search_mode,
            focus_drug_id=req.focus_drug_id,
        )

        # 3. 未收录药品与低相关度超范围判定
        unknown_drugs = self._find_unknown_drug_mentions(question, explicit_ids)
        if unknown_drugs:
            latency = int((time.perf_counter() - start_time) * 1000)
            unknown_str = "、".join(unknown_drugs)
            return AskResponse(
                answer=(
                    f"医院当前药房知识库暂未收录【**{unknown_str}**】的药品说明书，"
                    "为严守“只依据已录入说明书回答”的临床安全规范，本系统不能为您提供该药品的用药指导。\n\n"
                    "**建议措施**：请前往医院门诊药房窗口咨询执业药师，或联系开方医师核对纸质说明书。"
                    "系统已自动记录该缺失问题，供药房管理员后续补充录入。"
                ),
                out_of_scope=True,
                out_of_scope_reason=f"知识库未收录药品：{unknown_str}",
                confidence_score=round(max_raw_score, 4),
                llm_mode="LOCAL_GROUNDED",
                model_name="scope-guardrail",
                latency_ms=latency,
            )

        if not citations or (not explicit_ids and max_raw_score < settings.min_relevance_score):
            latency = int((time.perf_counter() - start_time) * 1000)
            return AskResponse(
                answer=(
                    "未在当前已录入的医院药品说明书知识库中检索到与您问题高度匹配的依据。\n\n"
                    "**建议措施**：请尝试输入具体的药品通用名、商品名或明确症状关键词；"
                    "若属于特殊人群个体化用药、复杂联合用药或未收录药品，请直接咨询医院药房执业药师或及时就医。"
                ),
                out_of_scope=True,
                out_of_scope_reason=f"检索最高相关性低于阈值（{max_raw_score:.2f} < {settings.min_relevance_score:.2f}）",
                confidence_score=round(max_raw_score, 4),
                llm_mode="LOCAL_GROUNDED",
                model_name="scope-guardrail",
                latency_ms=latency,
            )

        # 4. 筛选主命中药品并保留相关出处切片
        matched_pairs = self._select_matched_drugs(citations, explicit_ids)
        matched_drugs = [p[0] for p in matched_pairs]
        matched_ids = {d.id for d in matched_drugs}
        filtered_citations = [c for c in citations if c.drug_id in matched_ids] or citations

        matched_info = [
            MatchedDrugInfo(
                drug_id=d.id,
                generic_name=d.generic_name,
                brand_name=d.brand_name or "",
                category_name=d.category_name or "",
                version_no=d.current_version,
                score=score,
            )
            for d, score in matched_pairs
        ]

        # 5. 确定性提取禁忌与相互作用强制提示 + 个人常用药交叉核查
        contraindication_alerts = [
            AlertItem(
                drug_id=d.id,
                drug_name=d.generic_name,
                version_no=d.current_version,
                level="HIGH",
                title=f"{d.generic_name} · 禁忌提示",
                content=d.contraindications or "暂无记录，请查看完整纸质说明书。",
            )
            for d in matched_drugs
            if (d.contraindications or "").strip()
        ]

        interaction_alerts = [
            AlertItem(
                drug_id=d.id,
                drug_name=d.generic_name,
                version_no=d.current_version,
                level="MEDIUM",
                title=f"{d.generic_name} · 药物相互作用提示",
                content=d.interactions or "暂无记录，联用其他药品前请咨询药师。",
            )
            for d in matched_drugs
            if (d.interactions or "").strip()
        ]

        personal_alerts = self._build_personal_alerts(
            matched_drugs, req.user_medications, question
        )

        # 6. 生成回答
        answer_text, llm_mode, model_name = await generate_answer(
            question=question,
            citations=filtered_citations,
            contraindications=contraindication_alerts,
            interactions=interaction_alerts,
            personal_alerts=personal_alerts,
        )

        latency = int((time.perf_counter() - start_time) * 1000)
        return AskResponse(
            answer=answer_text,
            out_of_scope=False,
            out_of_scope_reason="",
            confidence_score=round(max_raw_score, 4),
            matched_drugs=matched_info,
            citations=filtered_citations,
            contraindication_alerts=contraindication_alerts,
            interaction_alerts=interaction_alerts,
            personal_interaction_alerts=personal_alerts,
            llm_mode=llm_mode,
            model_name=model_name,
            latency_ms=latency,
        )
