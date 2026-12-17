package com.pharmacy.rag.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pharmacy.rag.entity.*;
import com.pharmacy.rag.repository.*;
import com.pharmacy.rag.service.DrugKnowledgeService;
import com.pharmacy.rag.service.RagClientService;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.*;

@Component
public class DataInitializer implements ApplicationRunner {

    private final SysUserRepository userRepository;
    private final DrugCategoryRepository categoryRepository;
    private final DrugRepository drugRepository;
    private final DrugVersionRepository versionRepository;
    private final UserMedicationRepository medicationRepository;
    private final ConsultationLogRepository logRepository;
    private final ConsultationFeedbackRepository feedbackRepository;
    private final KnowledgeGapRepository gapRepository;
    private final DrugKnowledgeService knowledgeService;
    private final RagClientService ragClientService;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;

    public DataInitializer(
            SysUserRepository userRepository,
            DrugCategoryRepository categoryRepository,
            DrugRepository drugRepository,
            DrugVersionRepository versionRepository,
            UserMedicationRepository medicationRepository,
            ConsultationLogRepository logRepository,
            ConsultationFeedbackRepository feedbackRepository,
            KnowledgeGapRepository gapRepository,
            DrugKnowledgeService knowledgeService,
            RagClientService ragClientService,
            PasswordEncoder passwordEncoder,
            ObjectMapper objectMapper
    ) {
        this.userRepository = userRepository;
        this.categoryRepository = categoryRepository;
        this.drugRepository = drugRepository;
        this.versionRepository = versionRepository;
        this.medicationRepository = medicationRepository;
        this.logRepository = logRepository;
        this.feedbackRepository = feedbackRepository;
        this.gapRepository = gapRepository;
        this.knowledgeService = knowledgeService;
        this.ragClientService = ragClientService;
        this.passwordEncoder = passwordEncoder;
        this.objectMapper = objectMapper;
    }

    @Override
    public void run(ApplicationArguments args) {
        SysUser admin = userRepository.findByUsername("admin").orElseGet(() -> {
            SysUser u = new SysUser();
            u.setUsername("admin");
            u.setPasswordHash(passwordEncoder.encode("admin123"));
            u.setDisplayName("陈药师（药学部）");
            u.setRole("ADMIN");
            u.setPhone("13800138000");
            return userRepository.save(u);
        });

        SysUser demoUser = userRepository.findByUsername("user").orElseGet(() -> {
            SysUser u = new SysUser();
            u.setUsername("user");
            u.setPasswordHash(passwordEncoder.encode("user123"));
            u.setDisplayName("王明（门诊患者）");
            u.setRole("USER");
            u.setPhone("13900139000");
            return userRepository.save(u);
        });

        if (categoryRepository.count() == 0) {
            seedKnowledgeBase(admin, demoUser);
        }

        ragClientService.syncAllActiveDrugs();
    }

    private void seedKnowledgeBase(SysUser admin, SysUser demoUser) {
        Map<String, DrugCategory> cats = new LinkedHashMap<>();
        cats.put("解热镇痛抗炎药", saveCategory("解热镇痛抗炎药", "用于缓解发热、轻中度疼痛及非特异性炎症反应", 1));
        cats.put("抗菌药物", saveCategory("抗菌药物", "青霉素类、头孢菌素类等临床抗细菌感染药品", 2));
        cats.put("呼吸系统用药", saveCategory("呼吸系统用药", "镇咳、祛痰及缓解呼吸道黏液阻塞症状用药", 3));
        cats.put("消化系统用药", saveCategory("消化系统用药", "抑酸护胃、胃肠黏膜保护及止泻用药", 4));
        cats.put("心血管系统用药", saveCategory("心血管系统用药", "降压、抗血小板聚集与冠心病二级预防用药", 5));
        cats.put("内分泌与降糖药", saveCategory("内分泌与降糖药", "2型糖尿病血糖控制与胰岛素增敏一线用药", 6));
        cats.put("抗过敏药", saveCategory("抗过敏药", "第二代抗组胺药，缓解过敏性鼻炎与荨麻疹", 7));

        List<Drug> drugs = new ArrayList<>();

        drugs.add(saveDrugWithVersion(cats.get("解热镇痛抗炎药").getId(), "布洛芬缓释胶囊", "芬必得",
                "国药准字H10900089", "缓释胶囊", "0.3g*20粒", "中美天津史克制药有限公司", "OTC_A",
                "布洛芬,退烧药,止痛药,偏头痛,牙痛,痛经,发热,关节痛",
                "用于缓解轻至中度疼痛如头痛、关节痛、偏头痛、牙痛、肌肉痛、神经痛、痛经。也用于普通感冒或流行性感冒引起的发热。",
                "口服。成人一次1粒，一日2次（早晚各一次）。本品为缓释制剂，必须整粒吞服，不得打开或溶解后服用；建议餐后服用以减轻胃肠道刺激。",
                "1.对其他非甾体抗炎药过敏者禁用；2.孕妇及哺乳期妇女禁用；3.对阿司匹林过敏的哮喘患者禁用；4.严重肝、肾功能不全或严重心力衰竭者禁用；5.活动性消化道溃疡/出血患者禁用。",
                "1.少数病人可出现恶心、呕吐、胃烧灼感或轻度消化不良、胃肠道溃疡及出血、转氨酶升高；2.偶见头晕、头痛、耳鸣、嗜睡、下肢水肿或皮疹。",
                "1.本品为对症治疗药，用于止痛不得超过5天，用于解热不得超过3天；2.服药期间不得饮酒或含有酒精的饮料；3.避免同时服用其他含有解热镇痛药的复方感冒药。",
                "1.与阿司匹林或其他非甾体抗炎药同用时，会增加胃肠道不良反应并可能导致溃疡或出血风险升高，且可能减弱低剂量阿司匹林的抗血小板作用；2.与华法林等抗凝药合用增加出血风险；3.与降压药合用可能减弱降压效果。",
                "遮光，密封保存。", 2, admin.getDisplayName(), "2026年临床修订：细化整粒吞服要求及与阿司匹林联用出血警示"));

        drugs.add(saveDrugWithVersion(cats.get("解热镇痛抗炎药").getId(), "对乙酰氨基酚片", "泰诺林",
                "国药准字H31020309", "片剂", "0.5g*20片", "上海强生制药有限公司", "OTC_A",
                "对乙酰氨基酚,扑热息痛,退烧药,发烧,高热,头痛",
                "用于普通感冒或流行性感冒引起的发热，也用于缓解轻至中度疼痛如头痛、关节痛、偏头痛、牙痛、肌肉痛、神经痛、痛经。",
                "口服。12岁以上儿童及成人一次1片（0.5g），若持续发热或疼痛，可间隔4～6小时重复用药一次，24小时内不超过4片（每日最大剂量不超过2g）。",
                "严重肝肾功能不全者禁用；对本品成分过敏者禁用。",
                "偶见皮疹、荨麻疹、药热及粒细胞减少。长期大量用药会导致肝肾功能异常甚至药物性肝损伤。",
                "1.严格控制24小时总剂量，切勿与复方感冒药（如氨酚黄那敏、维C银翘片等含对乙酰氨基酚制剂）叠加服用；2.用药期间严禁饮酒，酒精会显著加重肝脏毒性；3.解热连续使用不超过3天。",
                "1.在长期饮酒或应用其他肝药酶诱导剂（如苯巴比妥、卡马西平）时，本品肝脏毒性增加；2.与氯霉素合用可延长后者半衰期；3.长期大剂量与抗凝药合用可能增强抗凝作用。",
                "密封，在阴凉干燥处保存。", 1, admin.getDisplayName(), "首次录入说明书"));

        drugs.add(saveDrugWithVersion(cats.get("抗菌药物").getId(), "阿莫西林胶囊", "阿莫仙",
                "国药准字H44021351", "胶囊剂", "0.25g*24粒", "珠海联邦制药股份有限公司", "RX",
                "阿莫西林,青霉素类,消炎药,抗生素,扁桃体炎,咽喉炎,支气管炎,尿路感染",
                "适用于敏感菌（不产β-内酰胺酶菌株）所致的溶血链球菌、肺炎链球菌等引起的中耳炎、鼻窦炎、咽炎、扁桃体炎等上呼吸道感染，以及泌尿生殖道感染、皮肤软组织感染。",
                "口服。成人一次0.5g（2粒），每6～8小时1次，一日剂量不超过4g。小儿一日剂量按体重20～40mg/kg，每8小时1次。需按医嘱完成完整疗程，不可症状好转即自行停药。",
                "青霉素过敏及青霉素皮肤试验阳性患者禁用。",
                "1.恶心、呕吐、腹泻及假膜性肠炎等胃肠道反应；2.皮疹、药物热和哮喘等过敏反应；3.偶见血清氨基转移酶轻度升高及念珠菌二重感染。",
                "1.用前必须详细询问青霉素及头孢菌素过敏史，并按医疗机构规范进行青霉素皮肤试验；2.传染性单核细胞增多症患者应用本品极易发生皮疹，应避免使用；3.严重肾功能减退者需调整给药间隔。",
                "1.丙磺舒竞争性减少本品在肾小管的分泌，合用可升高阿莫西林血药浓度；2.与别嘌醇合用可使皮疹发生率显著增加；3.阿莫西林可能降低口服避孕药疗效；4.与华法林合用时建议监测INR。",
                "遮光，密封保存。", 1, admin.getDisplayName(), "首次录入说明书"));

        drugs.add(saveDrugWithVersion(cats.get("抗菌药物").getId(), "头孢克肟分散片", "世福素",
                "国药准字H20041465", "分散片", "0.1g*12片", "广州白云山医药集团股份有限公司", "RX",
                "头孢克肟,三代头孢,消炎药,抗生素,支气管炎,肺炎,肾盂肾炎,膀胱炎",
                "对链球菌属、肺炎球菌、淋球菌、卡他布兰汉球菌、大肠杆菌等敏感菌引起的支气管炎、支气管扩张症合并感染、肺炎、肾盂肾炎、膀胱炎、淋球菌性尿道炎及中耳炎有效。",
                "口服。可直接以水吞服，或放入温水中分散均匀后口服。成人及体重30kg以上儿童一次0.1g（1片），一日2次；重症可增至一次0.2g，一日2次。",
                "对本品或其他头孢菌素类抗生素有过敏史者禁用；既往有青霉素过敏性休克史者一般应禁用。",
                "主要为腹泻、软便、胃部不适等消化道症状，偶见皮疹、荨麻疹、嗜酸性粒细胞增多及肝酶轻度升高。",
                "1.有青霉素过敏史患者应慎用并在严密观察下使用；2.严重肾功能障碍者须根据肌酐清除率减量；3.用药期间注意观察是否出现严重腹泻或血便（警惕假膜性肠炎）。",
                "1.与卡马西平合用时可使卡马西平血药浓度升高；2.与华法林等抗凝药合用时可延长凝血酶原时间，应注意监测出血倾向；3.避免与强效利尿剂呋塞米同用以免增加肾毒性风险。",
                "遮光，密封，在阴凉干燥处保存。", 1, admin.getDisplayName(), "首次录入说明书"));

        drugs.add(saveDrugWithVersion(cats.get("呼吸系统用药").getId(), "氢溴酸右美沙芬片", "右美沙芬",
                "国药准字H10980268", "片剂", "15mg*12片", "北京双鹤药业股份有限公司", "RX",
                "右美沙芬,镇咳药,干咳,刺激性咳嗽,无痰干咳",
                "用于干咳，包括上呼吸道感染（如感冒和咽炎）、支气管炎等引起的刺激性无痰干咳。",
                "口服。成人一次15～30mg（1～2片），一日3～4次；24小时内最大剂量不超过120mg。痰多患者不宜单独使用强力镇咳药。",
                "1.妊娠3个月内妇女、有精神病史者及哺乳期妇女禁用；2.正在服用单胺氧化酶抑制剂（MAOI）或停药不满14天者禁用；3.对本品过敏者禁用。",
                "可见头晕、头痛、嗜睡、易激动、嗳气、食欲缺乏、便秘、恶心、皮肤过敏等，停药后上述反应可自行消失。",
                "1.用药7天症状未缓解请咨询医师；2.哮喘患者、痰多的患者、肝肾功能不全患者慎用；3.服药期间不得驾驶机、车、船及从事高空作业或精密仪器操作；4.严格凭处方按规定剂量服用，防止滥用。",
                "1.严禁与单胺氧化酶抑制剂及5-羟色胺再摄取抑制剂（如氟西汀、帕罗西汀等抗抑郁药）合用，以免诱发致命性5-羟色胺综合征；2.不得与酒精及其他中枢神经系统抑制药同用。",
                "遮光，密封保存。", 1, admin.getDisplayName(), "首次录入说明书"));

        drugs.add(saveDrugWithVersion(cats.get("呼吸系统用药").getId(), "盐酸氨溴索口服溶液", "沐舒坦",
                "国药准字H20031314", "口服溶液剂", "100ml:0.6g", "上海勃林格殷格翰药业有限公司", "OTC_A",
                "氨溴索,化痰药,祛痰,咳嗽有痰,咳痰困难,支气管炎",
                "适用于痰液粘稠而不易咳出的急、慢性支气管炎、支气管哮喘、肺气肿等呼吸系统疾病引起的排痰困难。",
                "口服。成人及12岁以上儿童：通常在治疗最初2～3天，一次10ml，一日3次；然后减少为一次10ml，一日2次。建议在进餐时间随餐服用。",
                "已知对盐酸氨溴索或本品中任何辅料过敏者禁用。",
                "偶见轻度胃肠道不适（如胃部灼热、消化不良、恶心、呕吐）及过敏反应（皮疹、瘙痒）。极罕见严重皮肤黏膜过敏反应。",
                "1.应避免与强力镇咳药（如右美沙芬、可待因）同时使用，以免稀化的痰液堵塞气道；2.妊娠头3个月内妇女应慎用；3.本品不含蔗糖，糖尿病患者在医师指导下可按需选用。",
                "与抗生素（阿莫西林、头孢呋辛、红霉素、强力霉素）同时服用时，可提高抗生素在肺组织中的浓度分布；不宜与中枢镇咳药合用。",
                "密封，在阴凉处保存。", 1, admin.getDisplayName(), "首次录入说明书"));

        drugs.add(saveDrugWithVersion(cats.get("消化系统用药").getId(), "奥美拉唑肠溶胶囊", "洛赛克",
                "国药准字H20033444", "肠溶胶囊", "20mg*14粒", "阿斯利康制药有限公司", "RX",
                "奥美拉唑,质子泵抑制剂,胃药,反酸,烧心,胃溃疡,十二指肠溃疡,反流性食管炎",
                "适用于胃溃疡、十二指肠溃疡、应激性溃疡、反流性食管炎和卓-艾综合征（胃泌素瘤），亦常用于幽门螺杆菌根除联合方案。",
                "口服。必须整粒吞服，不可咀嚼、压碎或打开胶囊。一般消化性溃疡及反流性食管炎：成人一次20mg（1粒），一日1次，建议清晨餐前30分钟空腹服用。",
                "对本品过敏者、严重肾功能不全者及婴幼儿禁用；正在服用利匹韦林的患者禁用。",
                "常见头痛、腹泻、恶心、呕吐、便秘、腹痛和胃肠胀气；长期大剂量使用可能增加低镁血症、骨质疏松骨折及维生素B12缺乏风险。",
                "1.治疗胃溃疡前应先排除恶性胃部病变，以免掩盖症状延误诊断；2.长期用药患者应定期监测血镁与肝功能；3.哺乳期妇女及孕妇权衡利弊后遵医嘱慎用。",
                "1.奥美拉唑为CYP2C19抑制剂，与抗血小板药氯吡格雷合用时可能明显减弱氯吡格雷疗效，应避免合用；2.可升高阿司匹林或地高辛的胃肠吸收，与华法林、地西泮、苯妥英钠合用可能延缓后者代谢。",
                "遮光，密封，在干燥处保存。", 2, admin.getDisplayName(), "2026年临床修订：补充与氯吡格雷相互作用禁忌及餐前30分钟整粒吞服指引"));

        drugs.add(saveDrugWithVersion(cats.get("消化系统用药").getId(), "蒙脱石散", "思密达",
                "国药准字H20000690", "散剂", "3g*10袋", "博福-益普生(天津)制药有限公司", "OTC_A",
                "蒙脱石散,止泻药,拉肚子,急性腹泻,慢性腹泻,水样便",
                "用于成人及儿童急、慢性腹泻；也可用于食道、胃、十二指肠疾病引起的相关疼痛症状的辅助治疗。",
                "口服。将本品1袋（3g）倒入约50ml温开水中混匀快速服完。成人每次1袋，一日3次；儿童1岁以下每日1袋分3次，1～2岁每日1～2袋，2岁以上每日2～3袋。急性腹泻首剂可加倍。",
                "对蒙脱石散过敏者禁用；肠梗阻患者禁用。",
                "少数人可能出现轻微便秘，通常减量或停药后可缓解，偶见大便干结。",
                "1.治疗急性腹泻时应注意及时补充口服补液盐，纠正脱水与电解质紊乱；2.如服用过量或出现严重便秘请及时就医；3.儿童急性腹泻服药1天后症状无改善应尽快就诊。",
                "本品具有极强的消化道吸附覆盖能力，如需服用其他药物（如抗菌药、微生态活菌制剂或常用降压降糖药），建议与本品间隔至少2小时服用，以免影响其他药物吸收。",
                "密封，在干燥处保存。", 1, admin.getDisplayName(), "首次录入说明书"));

        drugs.add(saveDrugWithVersion(cats.get("心血管系统用药").getId(), "苯磺酸氨氯地平片", "络活喜",
                "国药准字H10950224", "片剂", "5mg*7片", "辉瑞制药有限公司", "RX",
                "氨氯地平,降压药,高血压,钙通道阻滞剂,冠心病,心绞痛",
                "1.高血压：可单独或与其他抗高血压药物合用治疗原发性高血压；2.冠心病：用于慢性稳定性心绞痛及血管痉挛性心绞痛。",
                "口服。治疗高血压和心绞痛的初始剂量为5mg（1片），一日1次，根据患者临床反应可逐渐增至最大剂量10mg，一日1次。固定时间服用（晨服为佳），不受进食影响。",
                "对二氢吡啶类钙拮抗剂或本品任何成分过敏者禁用；严重低血压、休克及重度主动脉瓣狭窄患者禁用。",
                "常见水肿（尤其是踝部外周水肿）、头痛、疲劳、嗜睡、恶心、腹痛、面红、心悸和头晕。",
                "1.肝功能受损患者本品半衰期延长，需从较低剂量（2.5mg）起始并缓慢加量；2.用药期间勿突然停药；3.服药期间避免大量饮用西柚汁（葡萄柚汁），虽对氨氯地平影响较小仍建议错开；4.定期监测血压与心率。",
                "1.与辛伐他汀合用时，辛伐他汀每日剂量不宜超过20mg；2.与强效CYP3A4抑制剂（如伊曲康唑、克拉霉素）合用可升高氨氯地平血药浓度导致低血压；3.与非甾体抗炎药（如布洛芬）合用可能减弱降压效应。",
                "遮光，密封保存。", 1, admin.getDisplayName(), "首次录入说明书"));

        drugs.add(saveDrugWithVersion(cats.get("心血管系统用药").getId(), "阿司匹林肠溶片", "拜阿司匹灵",
                "国药准字HJ20160685", "肠溶片", "100mg*30片", "拜耳医药保健有限公司", "RX",
                "阿司匹林,抗血小板,心梗预防,脑梗二级预防,心脑血管",
                "用于降低急性心肌梗死疑似患者的发病风险，预防心肌梗死复发，中风二级预防，降低短暂性脑缺血发作及其继发脑卒中风险，及稳定性/不稳定性心绞痛。",
                "口服。肠溶片必须整片用适量水吞服，不可嚼碎或掰开。建议在餐前至少30分钟服用，常规心脑血管预防剂量为一日1次，每次100mg（1片）。",
                "1.对阿司匹林及其他水杨酸类、非甾体抗炎药过敏者禁用；2.活动性消化道溃疡、出血或穿孔患者禁用；3.血友病、血小板减少等出血体质者禁用；4.严重肝肾功能衰竭、严重心衰及妊娠最后3个月禁用。",
                "常见上腹不适、恶心、呕吐、隐性或显性胃肠道出血；偶见皮肤紫癜、鼻出血、牙龈出血及支气管痉挛等过敏反应。",
                "1.手术或拔牙前请提前告知医师您正在长期服用阿司匹林；2.长期服药患者应注意观察黑便、牙龈出血等症状并定期复查大便潜血；3.用药期间避免饮酒。",
                "1.与布洛芬等非甾体抗炎药同用时，不仅显著增加消化道溃疡出血风险，还可能竞争结合位点拮抗阿司匹林的抗血小板保护作用；2.与华法林、氯吡格雷等抗凝/抗血小板药合用明显增加出血风险；3.可增强磺脲类降糖药的降血糖作用。",
                "密封，25℃以下干燥处保存。", 1, admin.getDisplayName(), "首次录入说明书"));

        drugs.add(saveDrugWithVersion(cats.get("内分泌与降糖药").getId(), "盐酸二甲双胍缓释片", "格华止",
                "国药准字H20023370", "缓释片", "0.5g*30片", "中美上海施贵宝制药有限公司", "RX",
                "二甲双胍,降糖药,2型糖尿病,高血糖,控糖",
                "用于单用饮食和运动治疗不能获良好控制的2型糖尿病患者；可单独使用，也可与磺脲类或胰岛素合用。",
                "口服。缓释片必须整片吞服，不可嚼碎或掰开。通常初始剂量为500mg（1片），一日1次随晚餐服用；根据血糖监测每周调整，最大推荐剂量一般不超过每日2000mg。",
                "1.严重肾功能不全（eGFR＜30 mL/min/1.73m²）禁用；2.急慢性代谢性酸中毒（含糖尿病酮症酸中毒、乳酸性酸中毒）禁用；3.严重感染、休克、缺氧或急性心衰患者禁用。",
                "治疗初期较常见恶心、呕吐、腹泻、腹痛及食欲下降等胃肠道反应，随餐或晚餐服可减轻；长期服用可能引起维生素B12水平降低。",
                "1.接受含碘造影剂静脉检查前48小时及检查后48小时需遵医嘱评估肾功能并酌情暂停本品；2.用药期间避免大量饮酒，以免诱发乳酸性酸中毒及低血糖；3.在粪便中可能见到不溶的药片空壳，属缓释制剂正常现象。",
                "1.与西咪替丁、多替拉韦等经肾小管排泌的阳离子药物合用可升高二甲双胍血药浓度；2.与糖皮质激素、利尿剂合用可能使血糖升高；3.与酒精同用显著增加乳酸性酸中毒风险。",
                "密封保存。", 1, admin.getDisplayName(), "首次录入说明书"));

        drugs.add(saveDrugWithVersion(cats.get("抗过敏药").getId(), "氯雷他定片", "开瑞坦",
                "国药准字H10970410", "片剂", "10mg*6片", "拜耳医药(上海)有限公司", "OTC_B",
                "氯雷他定,抗过敏药,过敏性鼻炎,打喷嚏,流鼻涕,荨麻疹,皮肤瘙痒",
                "用于缓解过敏性鼻炎有关的症状，如喷嚏、流涕、鼻痒、鼻塞以及眼部痒及烧灼感；亦适用于缓解慢性荨麻疹、瘙痒性皮肤病及其他过敏性皮肤病的症状及体征。",
                "口服。成人及12岁以上儿童：一日1次，一次10mg（1片）；2～12岁儿童体重＞30kg者一日1次，一次10mg，体重≤30kg者一日1次，一次5mg。",
                "对本品任何成分或氯雷他定过敏者禁用。",
                "较常见乏力、头痛、口干、轻度嗜睡及胃肠道不适（恶心、胃炎）；极少数见皮疹或肝酶轻微波动。",
                "1.严重肝功能不全患者应减量起始（隔日10mg）；2.作皮试前约48小时左右应停用本品，因抗组胺药能阻止或降低皮试阳性反应；3.妊娠期及哺乳期妇女慎用。",
                "同时服用酮康唑、红霉素或西咪替丁等肝药酶抑制剂可提高氯雷他定血药浓度，合用时应注意观察不良反应。",
                "遮光，密封保存。", 1, admin.getDisplayName(), "首次录入说明书"));

        // 预置常用药（用户“王明”长期在服心血管及降糖药）
        saveMed(demoUser.getId(), drugs.get(9).getId(), "阿司匹林肠溶片", "100mg", "每日1次（早餐前30分钟整片吞服）", "2025-09-12", "心血管二级预防长期用药", true);
        saveMed(demoUser.getId(), drugs.get(8).getId(), "苯磺酸氨氯地平片", "5mg", "每日1次（晨服）", "2025-06-01", "原发性高血压基础用药", true);
        saveMed(demoUser.getId(), drugs.get(10).getId(), "盐酸二甲双胍缓释片", "0.5g", "每日1次（随晚餐整片吞服）", "2025-11-05", "控糖基础用药", true);

        // 预置近 7 天审计日志（用于首页统计看板与审计追溯）
        LocalDateTime now = LocalDateTime.now();
        saveSeedConsultation(demoUser, "布洛芬缓释胶囊怎么吃？一天最多几粒？", "DRUG",
                "根据医院药房说明书检索结果：**布洛芬缓释胶囊（芬必得）** 成人一次 1 粒，一日 2 次（早晚各一次）。缓释胶囊必须整粒吞服，不可打开或溶解。`[布洛芬缓释胶囊-用法用量]`",
                drugs.get(0), false, null, 0.86, 1, now.minusDays(6).withHour(9).withMinute(15));
        saveSeedConsultation(demoUser, "奥美拉唑肠溶胶囊是饭前吃还是饭后吃？", "DRUG",
                "**奥美拉唑肠溶胶囊** 建议清晨餐前 30 分钟空腹整粒吞服，不可咀嚼或压碎胶囊壳。`[奥美拉唑肠溶胶囊-用法用量]`",
                drugs.get(6), false, null, 0.84, 1, now.minusDays(5).withHour(14).withMinute(20));
        saveSeedConsultation(demoUser, "扁桃体发炎细菌感染可以用什么药？", "SYMPTOM",
                "针对敏感菌引起的咽炎、扁桃体炎等上呼吸道感染，可依据医师处方评估使用 **阿莫西林胶囊**（使用前务必核查青霉素过敏史及皮试）。`[阿莫西林胶囊-适应症]`",
                drugs.get(2), false, null, 0.72, 1, now.minusDays(4).withHour(10).withMinute(40));
        saveSeedConsultation(demoUser, "司美格鲁肽注射液怎么打？", "DRUG",
                "医院当前药房知识库暂未收录【司美格鲁肽注射液】的药品说明书，建议咨询医院药房执业药师或内分泌科接诊医师。",
                null, true, "知识库未收录药品：司美格鲁肽注射液", 0.08, null, now.minusDays(3).withHour(16).withMinute(5));
        saveSeedConsultation(demoUser, "蒙脱石散可以和其他药一起吃吗？", "DRUG",
                "**蒙脱石散** 具有较强吸附作用，若需合并服用其他药品（如抗菌药或常用口服药），应与蒙脱石散间隔至少 2 小时服用。`[蒙脱石散-药物相互作用]`",
                drugs.get(7), false, null, 0.89, 1, now.minusDays(2).withHour(11).withMinute(12));
        saveSeedConsultation(demoUser, "氯雷他定片吃了会困吗？什么时候吃合适？", "DRUG",
                "**氯雷他定片** 成人一日 1 次，每次 10mg。少数患者可能出现轻度嗜睡、乏力或口干。`[氯雷他定片-不良反应]`",
                drugs.get(11), false, null, 0.81, 1, now.minusDays(1).withHour(15).withMinute(30));
        saveSeedConsultation(demoUser, "孟鲁司特钠咀嚼片儿童每天吃多少？", "DRUG",
                "医院当前药房知识库暂未收录【孟鲁司特钠咀嚼片】的药品说明书，请携带处方到药房发药窗口核对具体儿童剂量。",
                null, true, "知识库未收录药品：孟鲁司特钠咀嚼片", 0.06, -1, now.minusDays(1).withHour(18).withMinute(10));
        saveSeedConsultation(demoUser, "对乙酰氨基酚片每天最大剂量是多少？", "DRUG",
                "**对乙酰氨基酚片（泰诺林）** 成人一次 0.5g，24 小时内不超过 4 片（每日总剂量不超过 2g），切勿与含同成分的复方感冒药叠加。`[对乙酰氨基酚片-用法用量]`",
                drugs.get(1), false, null, 0.88, 1, now.minusHours(3));

        // 预置反馈
        saveFeedback(null, demoUser, 1, "ACCURATE", "布洛芬整粒吞服和阿司匹林联用冲突的提醒非常实用，避免了我乱吃药。", "RESOLVED", "感谢反馈，已登记您的心血管常用药，后续每次咨询都会继续为您核查联用禁忌。");
        saveFeedback(null, demoUser, -1, "MISSING_DRUG", "希望能尽快补充小儿常用的孟鲁司特钠咀嚼片说明书。", "REVIEWED", "已纳入药房知识库待补录清单，临床药师正在整理核对最新版说明书。");
        saveFeedback(null, demoUser, 1, "INCOMPLETE", "蒙脱石散如果配合益生菌一起吃，建议把先后顺序写得更明显一些。", "OPEN", null);

        // 预置知识库缺失问题
        saveGap("司美格鲁肽注射液怎么打？", "知识库未收录药品：司美格鲁肽注射液", "OUT_OF_SCOPE", 4, "PENDING", null, demoUser.getUsername());
        saveGap("孟鲁司特钠咀嚼片儿童每天吃多少？", "知识库未收录药品：孟鲁司特钠咀嚼片", "OUT_OF_SCOPE", 3, "IN_PROGRESS", "已分配临床药师核对最新版说明书", demoUser.getUsername());
        saveGap("连花清瘟胶囊可以和布洛芬一起吃吗？", "中成药与西药联合用药配伍说明", "USER_FEEDBACK", 2, "PENDING", null, demoUser.getUsername());
    }

    private DrugCategory saveCategory(String name, String desc, int sortOrder) {
        DrugCategory cat = new DrugCategory();
        cat.setName(name);
        cat.setDescription(desc);
        cat.setSortOrder(sortOrder);
        return categoryRepository.save(cat);
    }

    private Drug saveDrugWithVersion(
            Long categoryId, String genericName, String brandName, String approvalNo,
            String dosageForm, String spec, String manufacturer, String rxType, String aliases,
            String indications, String dosageUsage, String contraindications, String adverseReactions,
            String precautions, String interactions, String storage, int versionCount,
            String operator, String latestSummary
    ) {
        Drug d = new Drug();
        d.setCategoryId(categoryId);
        d.setGenericName(genericName);
        d.setBrandName(brandName);
        d.setApprovalNo(approvalNo);
        d.setDosageForm(dosageForm);
        d.setSpecification(spec);
        d.setManufacturer(manufacturer);
        d.setRxType(rxType);
        d.setAliases(aliases);
        d.setIndications(indications);
        d.setDosageUsage(dosageUsage);
        d.setContraindications(contraindications);
        d.setAdverseReactions(adverseReactions);
        d.setPrecautions(precautions);
        d.setInteractions(interactions);
        d.setStorage(storage);
        d.setStatus("ACTIVE");
        d.setCurrentVersion(versionCount);
        d.setUpdatedBy(operator);
        Drug saved = drugRepository.save(d);

        String snap = knowledgeService.buildSnapshotJson(saved);
        if (versionCount >= 2) {
            Drug v1Mock = new Drug();
            v1Mock.setCategoryId(saved.getCategoryId());
            v1Mock.setGenericName(saved.getGenericName());
            v1Mock.setBrandName(saved.getBrandName());
            v1Mock.setApprovalNo(saved.getApprovalNo());
            v1Mock.setDosageForm(saved.getDosageForm());
            v1Mock.setSpecification(saved.getSpecification());
            v1Mock.setManufacturer(saved.getManufacturer());
            v1Mock.setRxType(saved.getRxType());
            v1Mock.setAliases(saved.getAliases());
            v1Mock.setIndications(saved.getIndications());
            v1Mock.setDosageUsage(saved.getDosageUsage().replace("必须整粒吞服，不得打开或溶解后服用；建议餐后服用以减轻胃肠道刺激。", "温水吞服。")
                    .replace("建议清晨餐前30分钟空腹服用。", "每日一次口服。"));
            v1Mock.setContraindications(saved.getContraindications());
            v1Mock.setAdverseReactions(saved.getAdverseReactions());
            v1Mock.setPrecautions(saved.getPrecautions());
            v1Mock.setInteractions(saved.getGenericName().contains("布洛芬")
                    ? "与其他非甾体抗炎药同用会增加胃肠道不良反应。"
                    : (saved.getGenericName().contains("奥美拉唑")
                    ? "可影响部分经胃酸吸收药物的生物利用度。"
                    : saved.getInteractions()));
            v1Mock.setStorage(saved.getStorage());
            v1Mock.setStatus(saved.getStatus());

            DrugVersion v1 = new DrugVersion();
            v1.setDrugId(saved.getId());
            v1.setVersionNo(1);
            v1.setChangeSummary("首次结构化录入药品说明书");
            v1.setOperator(operator);
            v1.setSnapshotJson(knowledgeService.buildSnapshotJson(v1Mock));
            v1.setCreatedAt(LocalDateTime.now().minusDays(14));
            versionRepository.save(v1);
        }
        DrugVersion latest = new DrugVersion();
        latest.setDrugId(saved.getId());
        latest.setVersionNo(versionCount);
        latest.setChangeSummary(latestSummary);
        latest.setOperator(operator);
        latest.setSnapshotJson(snap);
        latest.setCreatedAt(LocalDateTime.now().minusDays(versionCount > 1 ? 2 : 14));
        versionRepository.save(latest);
        return saved;
    }

    private void saveMed(Long userId, Long drugId, String name, String dosage, String freq, String startDate, String notes, boolean active) {
        UserMedication med = new UserMedication();
        med.setUserId(userId);
        med.setDrugId(drugId);
        med.setDrugName(name);
        med.setDosage(dosage);
        med.setFrequency(freq);
        med.setStartDate(startDate);
        med.setNotes(notes);
        med.setActive(active);
        medicationRepository.save(med);
    }

    private void saveSeedConsultation(
            SysUser user, String question, String mode, String answer, Drug matchedDrug,
            boolean outOfScope, String reason, double score, Integer rating, LocalDateTime createdAt
    ) {
        ConsultationLog log = new ConsultationLog();
        log.setUserId(user.getId());
        log.setUsername(user.getUsername());
        log.setQuestion(question);
        log.setNormalizedQuestion(question.replaceAll("[？?！!。.,，\\s]+", ""));
        log.setSearchMode(mode);
        log.setAnswer(answer);
        try {
            if (matchedDrug != null) {
                log.setMatchedDrugsJson(objectMapper.writeValueAsString(List.of(Map.of(
                        "drugId", matchedDrug.getId(),
                        "genericName", matchedDrug.getGenericName(),
                        "brandName", matchedDrug.getBrandName() == null ? "" : matchedDrug.getBrandName(),
                        "versionNo", matchedDrug.getCurrentVersion(),
                        "score", score
                ))));
                log.setContraindicationAlertsJson(objectMapper.writeValueAsString(List.of(Map.of(
                        "drugId", matchedDrug.getId(),
                        "drugName", matchedDrug.getGenericName(),
                        "versionNo", matchedDrug.getCurrentVersion(),
                        "level", "HIGH",
                        "title", matchedDrug.getGenericName() + " · 禁忌提示",
                        "content", matchedDrug.getContraindications()
                ))));
                log.setInteractionAlertsJson(objectMapper.writeValueAsString(List.of(Map.of(
                        "drugId", matchedDrug.getId(),
                        "drugName", matchedDrug.getGenericName(),
                        "versionNo", matchedDrug.getCurrentVersion(),
                        "level", "MEDIUM",
                        "title", matchedDrug.getGenericName() + " · 药物相互作用提示",
                        "content", matchedDrug.getInteractions()
                ))));
            } else {
                log.setMatchedDrugsJson("[]");
                log.setContraindicationAlertsJson("[]");
                log.setInteractionAlertsJson("[]");
            }
            log.setCitationsJson("[]");
            log.setPersonalAlertsJson("[]");
        } catch (Exception ignored) {}
        log.setOutOfScope(outOfScope);
        log.setOutOfScopeReason(reason);
        log.setConfidenceScore(score);
        log.setLlmMode("LOCAL_GROUNDED");
        log.setModelName("local-grounded-rag");
        log.setLatencyMs(42);
        log.setFeedbackRating(rating);
        log.setCreatedAt(createdAt);
        logRepository.save(log);
    }

    private void saveFeedback(Long consultationId, SysUser user, int rating, String category, String comment, String status, String reply) {
        ConsultationFeedback fb = new ConsultationFeedback();
        fb.setConsultationId(consultationId);
        fb.setUserId(user.getId());
        fb.setUsername(user.getUsername());
        fb.setRating(rating);
        fb.setCategory(category);
        fb.setComment(comment);
        fb.setStatus(status);
        fb.setAdminReply(reply);
        feedbackRepository.save(fb);
    }

    private void saveGap(String q, String topic, String sourceType, int hits, String status, String note, String askedBy) {
        KnowledgeGap g = new KnowledgeGap();
        g.setQuestion(q);
        g.setExtractedTopic(topic);
        g.setSourceType(sourceType);
        g.setHitCount(hits);
        g.setStatus(status);
        g.setResolutionNote(note);
        g.setLastAskedBy(askedBy);
        gapRepository.save(g);
    }
}
