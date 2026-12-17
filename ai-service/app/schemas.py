from typing import Literal, Optional
from pydantic import BaseModel, Field


class DrugDocument(BaseModel):
    """同步至向量知识库的结构化药品说明书模型。"""

    id: int
    generic_name: str
    brand_name: Optional[str] = ""
    category_name: Optional[str] = ""
    dosage_form: Optional[str] = ""
    specification: Optional[str] = ""
    rx_type: Optional[str] = "RX"
    aliases: Optional[str] = ""
    indications: Optional[str] = ""
    dosage_usage: Optional[str] = ""
    contraindications: Optional[str] = ""
    adverse_reactions: Optional[str] = ""
    precautions: Optional[str] = ""
    interactions: Optional[str] = ""
    storage: Optional[str] = ""
    current_version: int = 1


class ChunkItem(BaseModel):
    """说明书切片检索结果及出处项。"""

    chunk_id: str
    drug_id: int
    drug_name: str
    brand_name: str = ""
    category_name: str = ""
    version_no: int = 1
    section_key: str
    section_label: str
    content: str
    score: float = 0.0


class AskRequest(BaseModel):
    """问答请求载荷。"""

    question: str = Field(..., min_length=1, max_length=1000)
    search_mode: Literal["AUTO", "DRUG", "SYMPTOM"] = "AUTO"
    focus_drug_id: Optional[int] = None
    user_medications: list[str] = Field(default_factory=list)


class AlertItem(BaseModel):
    """临床安全预警项（禁忌、相互作用及个人常用药联用风险）。"""

    drug_id: int
    drug_name: str
    version_no: int = 1
    level: Literal["HIGH", "MEDIUM"] = "HIGH"
    title: str
    content: str


class MatchedDrugInfo(BaseModel):
    """命中的药品摘要信息。"""

    drug_id: int
    generic_name: str
    brand_name: str = ""
    category_name: str = ""
    version_no: int = 1
    score: float = 0.0


class AskResponse(BaseModel):
    """RAG 问答结构化响应。"""

    answer: str
    out_of_scope: bool = False
    out_of_scope_reason: str = ""
    confidence_score: float = 0.0
    matched_drugs: list[MatchedDrugInfo] = Field(default_factory=list)
    citations: list[ChunkItem] = Field(default_factory=list)
    contraindication_alerts: list[AlertItem] = Field(default_factory=list)
    interaction_alerts: list[AlertItem] = Field(default_factory=list)
    personal_interaction_alerts: list[AlertItem] = Field(default_factory=list)
    llm_mode: Literal["LLM_API", "LOCAL_GROUNDED"] = "LOCAL_GROUNDED"
    model_name: str = "local-grounded-rag"
    latency_ms: int = 0
    disclaimer: str = (
        "免责声明：本回答仅依据医院已录入药品说明书检索生成，仅供安全用药参考，"
        "不替代临床医师诊断、处方及面对面药学服务；若症状持续或加重，请及时就医。"
    )
