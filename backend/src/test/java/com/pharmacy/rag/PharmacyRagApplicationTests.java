package com.pharmacy.rag;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pharmacy.rag.dto.QaDtos;
import com.pharmacy.rag.service.RagClientService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PharmacyRagApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private RagClientService ragClientService;

    private String loginAndGetToken(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.path("data").path("token").asText();
    }

    @Test
    void testAuthAndRoleAuthorization() throws Exception {
        String userToken = loginAndGetToken("user", "user123");
        String adminToken = loginAndGetToken("admin", "admin123");

        mockMvc.perform(get("/api/drugs")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(12));

        mockMvc.perform(get("/api/ops/overview")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/ops/overview")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.summary.activeDrugCount").value(12));
    }

    @Test
    void testDrugUpdateCreatesNewVersionAndSupportsRollback() throws Exception {
        String adminToken = loginAndGetToken("admin", "admin123");

        // 获取第一条药品
        MvcResult listRes = mockMvc.perform(get("/api/drugs?keyword=布洛芬")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode firstDrug = objectMapper.readTree(listRes.getResponse().getContentAsString())
                .path("data").path("items").get(0);
        long drugId = firstDrug.path("id").asLong();
        long catId = firstDrug.path("categoryId").asLong();
        int initialVersion = firstDrug.path("currentVersion").asInt();

        String updateBody = objectMapper.writeValueAsString(new java.util.LinkedHashMap<String, Object>() {{
            put("categoryId", catId);
            put("genericName", "布洛芬缓释胶囊");
            put("brandName", "芬必得");
            put("rxType", "OTC_A");
            put("indications", firstDrug.path("indications").asText());
            put("dosageUsage", "修订测试：成人一次1粒，一日2次，餐后整粒吞服。");
            put("contraindications", firstDrug.path("contraindications").asText());
            put("adverseReactions", firstDrug.path("adverseReactions").asText());
            put("precautions", firstDrug.path("precautions").asText());
            put("interactions", firstDrug.path("interactions").asText());
            put("storage", "遮光，密封保存。");
            put("status", "ACTIVE");
            put("changeSummary", "集成测试修订用法用量");
        }});

        mockMvc.perform(put("/api/drugs/" + drugId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentVersion").value(initialVersion + 1));

        MvcResult versionsRes = mockMvc.perform(get("/api/drugs/" + drugId + "/versions")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode versions = objectMapper.readTree(versionsRes.getResponse().getContentAsString()).path("data");
        assertThat(versions.size()).isGreaterThanOrEqualTo(2);
        long olderVersionId = versions.get(1).path("id").asLong();

        mockMvc.perform(post("/api/drugs/" + drugId + "/versions/" + olderVersionId + "/rollback")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentVersion").value(initialVersion + 2));
    }

    @Test
    void testQaConsultationOutOfScopeAutoRecordsKnowledgeGapAndExportsCsv() throws Exception {
        String userToken = loginAndGetToken("user", "user123");
        String adminToken = loginAndGetToken("admin", "admin123");

        when(ragClientService.ask(any())).thenReturn(new QaDtos.AiAskResponse(
                "医院暂未收录【利拉鲁肽注射液】的说明书，请咨询执业药师。",
                true,
                "知识库未收录药品：利拉鲁肽注射液",
                0.05,
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                "LOCAL_GROUNDED",
                "scope-guardrail",
                12,
                "免责声明"
        ));

        mockMvc.perform(post("/api/qa/ask")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"利拉鲁肽注射液怎么打？\",\"searchMode\":\"DRUG\",\"includePersonalMeds\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.outOfScope").value(true))
                .andExpect(jsonPath("$.data.checkedMedications.length()").value(3));

        mockMvc.perform(get("/api/ops/knowledge-gaps")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.question=='利拉鲁肽注射液怎么打？')]").isNotEmpty());

        MvcResult csvRes = mockMvc.perform(get("/api/ops/audit-logs/export")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        String csv = csvRes.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertThat(csv).contains("利拉鲁肽注射液怎么打？");
    }
}
