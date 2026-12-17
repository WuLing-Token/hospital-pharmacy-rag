import re
from dataclasses import dataclass
from app.schemas import DrugDocument

SECTIONS: list[tuple[str, str]] = [
    ("indications", "适应症"),
    ("dosage_usage", "用法用量"),
    ("contraindications", "禁忌"),
    ("adverse_reactions", "不良反应"),
    ("precautions", "注意事项"),
    ("interactions", "药物相互作用"),
    ("storage", "贮藏"),
]


@dataclass
class ChunkRecord:
    """内存向量库中存储的切片结构。"""

    chunk_id: str
    drug_id: int
    drug_name: str
    brand_name: str
    category_name: str
    version_no: int
    section_key: str
    section_label: str
    content: str
    search_text: str


def split_long_text(text: str, max_len: int = 380, overlap: int = 40) -> list[str]:
    """按中文句末标点或换行切分超长说明书段落，保留适量上下文重叠。"""
    cleaned = re.sub(r"\s+", " ", text or "").strip()
    if not cleaned:
        return []
    if len(cleaned) <= max_len:
        return [cleaned]

    sentences = [s.strip() for s in re.split(r"(?<=[。；！？\n])", cleaned) if s.strip()]
    chunks: list[str] = []
    current = ""

    for sent in sentences:
        if len(sent) > max_len:
            if current:
                chunks.append(current)
                current = ""
            start = 0
            while start < len(sent):
                end = min(len(sent), start + max_len)
                chunks.append(sent[start:end])
                if end >= len(sent):
                    break
                start = max(0, end - overlap)
            continue

        if not current:
            current = sent
        elif len(current) + len(sent) <= max_len:
            current += sent
        else:
            chunks.append(current)
            tail = current[-overlap:] if len(current) > overlap else current
            current = (tail + sent) if len(tail) + len(sent) <= max_len + overlap else sent

    if current:
        chunks.append(current)

    return chunks


def build_drug_chunks(drug: DrugDocument) -> list[ChunkRecord]:
    """将单条结构化药品说明书拆分为带元数据前缀的语义切片列表。"""
    records: list[ChunkRecord] = []
    alias_text = drug.aliases or ""
    brand = drug.brand_name or ""
    category = drug.category_name or ""
    meta_prefix = " ".join(
        p for p in [drug.generic_name, brand, category, alias_text] if p
    )

    basic_parts = [
        f"通用名称：{drug.generic_name}",
        f"商品名称：{brand}" if brand else "",
        f"药品分类：{category}" if category else "",
        f"剂型规格：{drug.dosage_form or ''} {drug.specification or ''}".strip(),
        f"常见别名与关联症状：{alias_text}" if alias_text else "",
    ]
    basic_content = "；".join(p for p in basic_parts if p and not p.endswith("："))
    if basic_content:
        records.append(
            ChunkRecord(
                chunk_id=f"drug_{drug.id}_v{drug.current_version}_basic_info_0",
                drug_id=drug.id,
                drug_name=drug.generic_name,
                brand_name=brand,
                category_name=category,
                version_no=drug.current_version,
                section_key="basic_info",
                section_label="基本信息与规格",
                content=basic_content,
                search_text=f"{meta_prefix} 基本信息与规格 {basic_content}",
            )
        )

    for section_key, section_label in SECTIONS:
        raw_value = getattr(drug, section_key, "") or ""
        parts = split_long_text(raw_value)
        for idx, part in enumerate(parts):
            records.append(
                ChunkRecord(
                    chunk_id=f"drug_{drug.id}_v{drug.current_version}_{section_key}_{idx}",
                    drug_id=drug.id,
                    drug_name=drug.generic_name,
                    brand_name=brand,
                    category_name=category,
                    version_no=drug.current_version,
                    section_key=section_key,
                    section_label=section_label,
                    content=part,
                    search_text=f"{meta_prefix} {section_label} {part}",
                )
            )

    return records
