from fastapi.testclient import TestClient
from app.main import app, vector_store
from app.schemas import DrugDocument

SAMPLE_DRUGS = [
    DrugDocument(
        id=1,
        generic_name="布洛芬缓释胶囊",
        brand_name="芬必得",
        category_name="解热镇痛抗炎药",
        dosage_form="缓释胶囊",
        specification="0.3g",
        rx_type="OTC_A",
        aliases="布洛芬,退烧药,止痛药,头痛,牙痛,关节痛,发热",
        indications="用于缓解轻至中度疼痛如头痛、关节痛、偏头痛、牙痛、肌肉痛、神经痛、痛经。也用于普通感冒或流行性感冒引起的发热。",
        dosage_usage="口服。成人一次1粒，一日2次（早晚各一次）。缓释胶囊必须整粒吞服，不得打开或溶解后服用。",
        contraindications="1.对其他非甾体抗炎药过敏者禁用；2.孕妇及哺乳期妇女禁用；3.对阿司匹林过敏的哮喘患者禁用；4.严重肝肾功能不全或严重心力衰竭者禁用。",
        adverse_reactions="少数病人可出现恶心、呕吐、胃烧灼感或轻度消化不良、胃肠道溃疡及出血、头晕、耳鸣、皮疹等。",
        precautions="本品为对症治疗药，用于止痛不得超过5天，用于解热不得超过3天；服药期间不得饮酒或含有酒精的饮料。",
        interactions="与阿司匹林或其他非甾体抗炎药同用时，会增加胃肠道不良反应并可能导致溃疡或出血风险升高；与抗凝药华法林合用增加出血风险。",
        storage="遮光，密封保存。",
        current_version=2,
    ),
    DrugDocument(
        id=10,
        generic_name="阿司匹林肠溶片",
        brand_name="拜阿司匹灵",
        category_name="心血管系统用药",
        dosage_form="肠溶片",
        specification="100mg",
        rx_type="RX",
        aliases="阿司匹林,抗血小板,心脑血管预防",
        indications="用于降低急性心肌梗死疑似患者的发病风险，预防心肌梗死复发、中风二级预防及稳定型/不稳定型心绞痛。",
        dosage_usage="口服。肠溶片应整片用适量水吞服，建议餐前30分钟服用，常规预防剂量为一日1次，每次100mg。",
        contraindications="1.对水杨酸类或非甾体抗炎药过敏者禁用；2.活动性消化道溃疡或出血患者禁用；3.出血体质者、严重肝肾功能衰竭及妊娠晚期禁用。",
        adverse_reactions="常见上腹不适、恶心、胃肠道出血；偶见皮疹、支气管痉挛等过敏反应。",
        precautions="长期服用应监测大便潜血与血常规；避免与布洛芬等药物同时无序联用。",
        interactions="与布洛芬等非甾体抗炎药同用可能拮抗阿司匹林不可逆的血小板抑制作用，并显著增加消化道出血风险。",
        storage="密封，25℃以下干燥处保存。",
        current_version=1,
    ),
    DrugDocument(
        id=3,
        generic_name="阿莫西林胶囊",
        brand_name="阿莫仙",
        category_name="抗菌药物",
        dosage_form="胶囊剂",
        specification="0.25g",
        rx_type="RX",
        aliases="阿莫西林,消炎药,青霉素类,细菌感染,扁桃体炎",
        indications="适用于敏感菌所致的呼吸道感染、泌尿生殖道感染、皮肤软组织感染及急性单纯性淋病等。",
        dosage_usage="口服。成人一次0.5g，每6～8小时1次，一日剂量不超过4g；小儿按体重一日20～40mg/kg，每8小时1次。",
        contraindications="青霉素过敏及青霉素皮肤试验阳性患者禁用。",
        adverse_reactions="恶心、呕吐、腹泻及假膜性肠炎等胃肠道反应；皮疹、药物热和哮喘等过敏反应。",
        precautions="用前必须详细询问药物过敏史并按规定做青霉素皮肤试验；传染性单核细胞增多症患者应用本品易发生皮疹。",
        interactions="丙磺舒可延缓本品经肾排泄；与别嘌醇合用皮疹发生率增加。",
        storage="遮光，密封保存。",
        current_version=1,
    ),
]

client = TestClient(app)


def setup_function() -> None:
    vector_store.sync_all(SAMPLE_DRUGS)


def test_health_and_chunks():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["drug_count"] == 3
    assert body["chunk_count"] >= 18

    chunks_res = client.get("/api/rag/chunks/1")
    assert chunks_res.status_code == 200
    assert any(c["section_key"] == "dosage_usage" for c in chunks_res.json())


def test_drug_question_with_personal_interaction_alert():
    res = client.post(
        "/api/rag/ask",
        json={
            "question": "布洛芬缓释胶囊怎么吃？能掰开吃吗？",
            "search_mode": "DRUG",
            "user_medications": ["阿司匹林肠溶片"],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["out_of_scope"] is False
    assert "整粒吞服" in data["answer"]
    assert len(data["citations"]) >= 1
    assert any(c["drug_name"] == "布洛芬缓释胶囊" for c in data["citations"])
    assert len(data["contraindication_alerts"]) >= 1
    assert len(data["interaction_alerts"]) >= 1
    assert len(data["personal_interaction_alerts"]) >= 1
    assert "阿司匹林" in data["personal_interaction_alerts"][0]["title"]


def test_symptom_search_matches_indications():
    res = client.post(
        "/api/rag/ask",
        json={"question": "扁桃体发炎细菌感染可以用什么药？", "search_mode": "SYMPTOM"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["out_of_scope"] is False
    assert any(d["generic_name"] == "阿莫西林胶囊" for d in data["matched_drugs"])


def test_unknown_drug_triggers_out_of_scope():
    res = client.post(
        "/api/rag/ask",
        json={"question": "利格列汀片每天吃几片？"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["out_of_scope"] is True
    assert "利格列汀片" in data["out_of_scope_reason"]
    assert "每天吃几片" not in data["out_of_scope_reason"]


def test_red_flag_emergency_intercepted():
    res = client.post(
        "/api/rag/ask",
        json={"question": "我现在胸痛而且呼吸困难，吃什么药？"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["out_of_scope"] is True
    assert "胸痛" in data["out_of_scope_reason"]
