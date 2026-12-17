import logging
import httpx
from app.config import settings
from app.prompts import SYSTEM_PROMPT
from app.schemas import AlertItem, ChunkItem

logger = logging.getLogger(__name__)


def local_grounded_synthesize(
    question: str,
    citations: list[ChunkItem],
    contraindications: list[AlertItem],
    interactions: list[AlertItem],
    personal_alerts: list[AlertItem],
) -> str:
    """当未配置外部 LLM Key 或外部接口不可用时，基于检索到的说明书片段进行本地循证生成。"""
    if not citations:
        return (
            "当前药房知识库中未检索到足以回答该问题的药品说明书片段。"
            "为保障用药安全，建议您携带具体药盒或处方咨询医院药房执业药师或接诊医师。"
        )

    lines: list[str] = ["根据医院药房已录入药品说明书检索结果，为您整理以下循证用药参考：", ""]

    if personal_alerts:
        lines.append("### 个人在服常用药联用风险提醒")
        for alert in personal_alerts:
            lines.append(f"- **【高风险警示】{alert.title}**：{alert.content}")
        lines.append("")

    lines.append("### 说明书循证检索要点")
    seen_pairs: set[tuple[int, str]] = set()
    for item in citations[:6]:
        key = (item.drug_id, item.section_key)
        if key in seen_pairs and len(seen_pairs) >= 3:
            continue
        seen_pairs.add(key)
        brand_suffix = f"（{item.brand_name}）" if item.brand_name else ""
        lines.append(
            f"- **{item.drug_name}{brand_suffix} · {item.section_label}**："
            f"{item.content} `[{item.drug_name}-{item.section_label}]`"
        )

    if contraindications:
        lines.append("")
        lines.append("### 重点禁忌核对")
        for alert in contraindications:
            lines.append(f"- **{alert.drug_name}**：{alert.content} `[{alert.drug_name}-禁忌]`")

    if interactions:
        lines.append("")
        lines.append("### 药物相互作用提示")
        for alert in interactions:
            lines.append(f"- **{alert.drug_name}**：{alert.content} `[{alert.drug_name}-药物相互作用]`")

    lines.append("")
    lines.append("如您的症状持续未缓解或合并肝肾功能异常、妊娠哺乳等特殊情况，请及时咨询执业药师或临床医师。")
    return "\n".join(lines)


async def generate_answer(
    question: str,
    citations: list[ChunkItem],
    contraindications: list[AlertItem],
    interactions: list[AlertItem],
    personal_alerts: list[AlertItem],
) -> tuple[str, str, str]:
    """调用外部 OpenAI 兼容模型或自动回退到本地说明书循证引擎。返回 (answer, llm_mode, model_name)。"""
    api_key = (settings.llm_api_key or "").strip()
    if not api_key:
        text = local_grounded_synthesize(
            question, citations, contraindications, interactions, personal_alerts
        )
        return text, "LOCAL_GROUNDED", "local-grounded-rag"

    context_blocks = []
    for idx, c in enumerate(citations, start=1):
        context_blocks.append(
            f"[{idx}] 药品：{c.drug_name}（版本 v{c.version_no}） | 章节：{c.section_label}\n内容：{c.content}"
        )

    personal_block = (
        "\n".join(f"- {a.title}: {a.content}" for a in personal_alerts)
        if personal_alerts
        else "无明显检出的常用药交叉记录（仍请核对完整相互作用说明）。"
    )

    user_prompt = (
        f"【患者咨询问题】\n{question}\n\n"
        f"【说明书检索片段】\n" + "\n\n".join(context_blocks) + "\n\n"
        f"【患者当前常用药联用核查】\n{personal_block}\n\n"
        "请严格依据以上说明书片段进行专业解答，确保注明 [药品名-章节] 出处并强调禁忌与相互作用。"
    )

    base_url = settings.llm_base_url.rstrip("/")
    url = f"{base_url}/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": settings.llm_model,
        "temperature": 0.1,
        "max_tokens": 900,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=settings.llm_timeout_seconds) as client:
            resp = await client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
            content = data["choices"][0]["message"]["content"].strip()
            if content:
                return content, "LLM_API", settings.llm_model
    except Exception as exc:
        logger.warning("外部 LLM 调用失败，自动回退到本地说明书循证模式: %s", exc)

    fallback = local_grounded_synthesize(
        question, citations, contraindications, interactions, personal_alerts
    )
    return fallback, "LOCAL_GROUNDED", "local-grounded-fallback"
