package com.pharmacy.rag.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pharmacy.rag.dto.QaDtos;
import com.pharmacy.rag.entity.ConsultationLog;
import com.pharmacy.rag.entity.KnowledgeGap;
import com.pharmacy.rag.entity.UserMedication;
import com.pharmacy.rag.repository.ConsultationLogRepository;
import com.pharmacy.rag.repository.KnowledgeGapRepository;
import com.pharmacy.rag.repository.UserMedicationRepository;
import com.pharmacy.rag.security.UserPrincipal;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

@Service
public class QaService {

    private final RagClientService ragClientService;
    private final UserMedicationRepository medicationRepository;
    private final ConsultationLogRepository logRepository;
    private final KnowledgeGapRepository gapRepository;
    private final ObjectMapper objectMapper;

    public QaService(
            RagClientService ragClientService,
            UserMedicationRepository medicationRepository,
            ConsultationLogRepository logRepository,
            KnowledgeGapRepository gapRepository,
            ObjectMapper objectMapper
    ) {
        this.ragClientService = ragClientService;
        this.medicationRepository = medicationRepository;
        this.logRepository = logRepository;
        this.gapRepository = gapRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public QaDtos.QaAnswerDto ask(UserPrincipal user, QaDtos.QaAskRequest req) {
        String searchMode = (req.searchMode() == null || req.searchMode().isBlank())
                ? "AUTO" : req.searchMode().trim().toUpperCase();
        boolean includeMeds = req.includePersonalMeds() == null || req.includePersonalMeds();

        List<String> activeMedNames = includeMeds
                ? medicationRepository.findByUserIdAndActiveTrueOrderByCreatedAtDesc(user.userId())
                .stream()
                .map(UserMedication::getDrugName)
                .distinct()
                .toList()
                : Collections.emptyList();

        QaDtos.AiAskPayload payload = new QaDtos.AiAskPayload(
                req.question().trim(),
                searchMode,
                req.focusDrugId(),
                activeMedNames
        );

        QaDtos.AiAskResponse aiResp = ragClientService.ask(payload);

        boolean outOfScope = Boolean.TRUE.equals(aiResp.outOfScope());
        double confidence = aiResp.confidenceScore() != null ? aiResp.confidenceScore() : 0.0;
        int latencyMs = aiResp.latencyMs() != null ? aiResp.latencyMs() : 0;
        List<QaDtos.MatchedDrugDto> matched = safeList(aiResp.matchedDrugs());
        List<QaDtos.CitationDto> citations = safeList(aiResp.citations());
        List<QaDtos.AlertDto> contraAlerts = safeList(aiResp.contraindicationAlerts());
        List<QaDtos.AlertDto> interAlerts = safeList(aiResp.interactionAlerts());
        List<QaDtos.AlertDto> personalAlerts = safeList(aiResp.personalInteractionAlerts());

        ConsultationLog logEntry = new ConsultationLog();
        logEntry.setUserId(user.userId());
        logEntry.setUsername(user.username());
        logEntry.setQuestion(req.question().trim());
        logEntry.setNormalizedQuestion(normalizeQuestion(req.question()));
        logEntry.setSearchMode(searchMode);
        logEntry.setAnswer(aiResp.answer());
        logEntry.setMatchedDrugsJson(toJson(matched));
        logEntry.setCitationsJson(toJson(citations));
        logEntry.setContraindicationAlertsJson(toJson(contraAlerts));
        logEntry.setInteractionAlertsJson(toJson(interAlerts));
        logEntry.setPersonalAlertsJson(toJson(personalAlerts));
        logEntry.setOutOfScope(outOfScope);
        logEntry.setOutOfScopeReason(aiResp.outOfScopeReason());
        logEntry.setConfidenceScore(confidence);
        logEntry.setLlmMode(aiResp.llmMode());
        logEntry.setModelName(aiResp.modelName());
        logEntry.setLatencyMs(latencyMs);

        ConsultationLog saved = logRepository.save(logEntry);

        if (outOfScope) {
            recordKnowledgeGap(req.question().trim(), aiResp.outOfScopeReason(), "OUT_OF_SCOPE", user.username());
        }

        return new QaDtos.QaAnswerDto(
                saved.getId(),
                saved.getQuestion(),
                searchMode,
                saved.getAnswer(),
                outOfScope,
                saved.getOutOfScopeReason() == null ? "" : saved.getOutOfScopeReason(),
                confidence,
                matched,
                citations,
                contraAlerts,
                interAlerts,
                personalAlerts,
                activeMedNames,
                saved.getLlmMode(),
                saved.getModelName(),
                latencyMs,
                aiResp.disclaimer(),
                saved.getCreatedAt()
        );
    }

    public void recordKnowledgeGap(String question, String topic, String sourceType, String username) {
        String cleaned = question.trim();
        if (cleaned.length() > 480) {
            cleaned = cleaned.substring(0, 480);
        }
        String finalTopic = (topic == null || topic.isBlank()) ? "待药师核查补充" : topic;
        if (finalTopic.length() > 110) {
            finalTopic = finalTopic.substring(0, 110);
        }

        KnowledgeGap gap = gapRepository.findFirstByQuestionIgnoreCase(cleaned).orElse(null);
        if (gap != null) {
            gap.setHitCount(gap.getHitCount() + 1);
            gap.setLastAskedBy(username);
            if ("RESOLVED".equalsIgnoreCase(gap.getStatus()) || "IGNORED".equalsIgnoreCase(gap.getStatus())) {
                gap.setStatus("PENDING");
            }
            gapRepository.save(gap);
        } else {
            KnowledgeGap created = new KnowledgeGap();
            created.setQuestion(cleaned);
            created.setExtractedTopic(finalTopic);
            created.setSourceType(sourceType);
            created.setHitCount(1);
            created.setStatus("PENDING");
            created.setLastAskedBy(username);
            gapRepository.save(created);
        }
    }

    private String normalizeQuestion(String q) {
        String s = q.trim().replaceAll("[？?！!。.,，\\s]+", "");
        return s.length() > 120 ? s.substring(0, 120) : s;
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception ex) {
            return "[]";
        }
    }

    private static <T> List<T> safeList(List<T> input) {
        return input == null ? Collections.emptyList() : input;
    }
}
