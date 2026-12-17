package com.pharmacy.rag.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;
import java.util.List;

public class RecordDtos {

    public record MedicationRequest(
            Long drugId,
            @NotBlank(message = "药品名称不能为空") String drugName,
            String dosage,
            String frequency,
            String startDate,
            String notes,
            Boolean active
    ) {}

    public record FeedbackRequest(
            Long consultationId,
            @NotNull(message = "请给出评分") Integer rating,
            @NotBlank(message = "请选择反馈分类") String category,
            String comment
    ) {}

    public record FeedbackReplyRequest(
            @NotBlank(message = "请选择处理状态") String status,
            String adminReply
    ) {}

    public record KnowledgeGapRequest(
            @NotBlank(message = "问题内容不能为空") String question,
            String extractedTopic
    ) {}

    public record KnowledgeGapUpdateRequest(
            @NotBlank(message = "请选择状态") String status,
            String resolutionNote
    ) {}

    public record ConsultationDetailDto(
            Long id,
            Long userId,
            String username,
            String question,
            String searchMode,
            String answer,
            List<QaDtos.MatchedDrugDto> matchedDrugs,
            List<QaDtos.CitationDto> citations,
            List<QaDtos.AlertDto> contraindicationAlerts,
            List<QaDtos.AlertDto> interactionAlerts,
            List<QaDtos.AlertDto> personalInteractionAlerts,
            Boolean outOfScope,
            String outOfScopeReason,
            Double confidenceScore,
            String llmMode,
            String modelName,
            Integer latencyMs,
            Integer feedbackRating,
            LocalDateTime createdAt
    ) {}
}
