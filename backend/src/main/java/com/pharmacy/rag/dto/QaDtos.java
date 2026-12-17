package com.pharmacy.rag.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalDateTime;
import java.util.List;

public class QaDtos {

    public record QaAskRequest(
            @NotBlank(message = "请输入您要咨询的用药问题") String question,
            String searchMode,
            Long focusDrugId,
            Boolean includePersonalMeds
    ) {}

    public record AiAskPayload(
            String question,
            @JsonProperty("search_mode") String searchMode,
            @JsonProperty("focus_drug_id") Long focusDrugId,
            @JsonProperty("user_medications") List<String> userMedications
    ) {}

    public record RagSyncPayload(
            Long id,
            @JsonProperty("generic_name") String genericName,
            @JsonProperty("brand_name") String brandName,
            @JsonProperty("category_name") String categoryName,
            @JsonProperty("dosage_form") String dosageForm,
            String specification,
            @JsonProperty("rx_type") String rxType,
            String aliases,
            String indications,
            @JsonProperty("dosage_usage") String dosageUsage,
            String contraindications,
            @JsonProperty("adverse_reactions") String adverseReactions,
            String precautions,
            String interactions,
            String storage,
            @JsonProperty("current_version") Integer currentVersion
    ) {}

    public record CitationDto(
            @JsonAlias("chunk_id") String chunkId,
            @JsonAlias("drug_id") Long drugId,
            @JsonAlias("drug_name") String drugName,
            @JsonAlias("brand_name") String brandName,
            @JsonAlias("category_name") String categoryName,
            @JsonAlias("version_no") Integer versionNo,
            @JsonAlias("section_key") String sectionKey,
            @JsonAlias("section_label") String sectionLabel,
            String content,
            Double score
    ) {}

    public record AlertDto(
            @JsonAlias("drug_id") Long drugId,
            @JsonAlias("drug_name") String drugName,
            @JsonAlias("version_no") Integer versionNo,
            String level,
            String title,
            String content
    ) {}

    public record MatchedDrugDto(
            @JsonAlias("drug_id") Long drugId,
            @JsonAlias("generic_name") String genericName,
            @JsonAlias("brand_name") String brandName,
            @JsonAlias("category_name") String categoryName,
            @JsonAlias("version_no") Integer versionNo,
            Double score
    ) {}

    public record AiAskResponse(
            String answer,
            @JsonAlias("out_of_scope") Boolean outOfScope,
            @JsonAlias("out_of_scope_reason") String outOfScopeReason,
            @JsonAlias("confidence_score") Double confidenceScore,
            @JsonAlias("matched_drugs") List<MatchedDrugDto> matchedDrugs,
            List<CitationDto> citations,
            @JsonAlias("contraindication_alerts") List<AlertDto> contraindicationAlerts,
            @JsonAlias("interaction_alerts") List<AlertDto> interactionAlerts,
            @JsonAlias("personal_interaction_alerts") List<AlertDto> personalInteractionAlerts,
            @JsonAlias("llm_mode") String llmMode,
            @JsonAlias("model_name") String modelName,
            @JsonAlias("latency_ms") Integer latencyMs,
            String disclaimer
    ) {}

    public record QaAnswerDto(
            Long consultationId,
            String question,
            String searchMode,
            String answer,
            boolean outOfScope,
            String outOfScopeReason,
            double confidenceScore,
            List<MatchedDrugDto> matchedDrugs,
            List<CitationDto> citations,
            List<AlertDto> contraindicationAlerts,
            List<AlertDto> interactionAlerts,
            List<AlertDto> personalInteractionAlerts,
            List<String> checkedMedications,
            String llmMode,
            String modelName,
            int latencyMs,
            String disclaimer,
            LocalDateTime createdAt
    ) {}

    public record AiHealthDto(
            String status,
            @JsonAlias("drug_count") Integer drugCount,
            @JsonAlias("chunk_count") Integer chunkCount,
            @JsonAlias("llm_configured") Boolean llmConfigured,
            @JsonAlias("llm_model") String llmModel
    ) {}
}
