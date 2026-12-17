package com.pharmacy.rag.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pharmacy.rag.common.BusinessException;
import com.pharmacy.rag.dto.QaDtos;
import com.pharmacy.rag.dto.RecordDtos;
import com.pharmacy.rag.entity.ConsultationFeedback;
import com.pharmacy.rag.entity.ConsultationLog;
import com.pharmacy.rag.entity.UserMedication;
import com.pharmacy.rag.repository.ConsultationFeedbackRepository;
import com.pharmacy.rag.repository.ConsultationLogRepository;
import com.pharmacy.rag.repository.UserMedicationRepository;
import com.pharmacy.rag.security.UserPrincipal;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class RecordService {

    private final ConsultationLogRepository logRepository;
    private final UserMedicationRepository medicationRepository;
    private final ConsultationFeedbackRepository feedbackRepository;
    private final QaService qaService;
    private final ObjectMapper objectMapper;

    public RecordService(
            ConsultationLogRepository logRepository,
            UserMedicationRepository medicationRepository,
            ConsultationFeedbackRepository feedbackRepository,
            QaService qaService,
            ObjectMapper objectMapper
    ) {
        this.logRepository = logRepository;
        this.medicationRepository = medicationRepository;
        this.feedbackRepository = feedbackRepository;
        this.qaService = qaService;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> listConsultations(UserPrincipal user, String keyword, int page, int size) {
        String kw = keyword == null ? "" : keyword.trim().toLowerCase();
        List<RecordDtos.ConsultationDetailDto> filtered = logRepository
                .findByUserIdOrderByCreatedAtDesc(user.userId()).stream()
                .filter(c -> kw.isEmpty()
                        || (c.getQuestion() != null && c.getQuestion().toLowerCase().contains(kw))
                        || (c.getAnswer() != null && c.getAnswer().toLowerCase().contains(kw)))
                .map(this::toDetailDto)
                .toList();

        int safePage = Math.max(page, 1);
        int safeSize = Math.max(1, Math.min(size, 50));
        int total = filtered.size();
        int fromIdx = Math.min((safePage - 1) * safeSize, total);
        int toIdx = Math.min(fromIdx + safeSize, total);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("items", filtered.subList(fromIdx, toIdx));
        res.put("total", total);
        res.put("page", safePage);
        res.put("size", safeSize);
        return res;
    }

    @Transactional
    public void deleteConsultation(UserPrincipal user, Long id) {
        ConsultationLog log = logRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "咨询记录不存在"));
        if (!Objects.equals(log.getUserId(), user.userId()) && !user.isAdmin()) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "无权删除他人咨询记录");
        }
        logRepository.deleteById(id);
    }

    public List<UserMedication> listMedications(UserPrincipal user) {
        return medicationRepository.findByUserIdOrderByActiveDescCreatedAtDesc(user.userId());
    }

    @Transactional
    public UserMedication createMedication(UserPrincipal user, RecordDtos.MedicationRequest req) {
        UserMedication med = new UserMedication();
        med.setUserId(user.userId());
        med.setDrugId(req.drugId());
        med.setDrugName(req.drugName().trim());
        med.setDosage(req.dosage());
        med.setFrequency(req.frequency());
        med.setStartDate(req.startDate());
        med.setNotes(req.notes());
        med.setActive(req.active() == null || req.active());
        return medicationRepository.save(med);
    }

    @Transactional
    public UserMedication updateMedication(UserPrincipal user, Long id, RecordDtos.MedicationRequest req) {
        UserMedication med = medicationRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "常用药记录不存在"));
        if (!Objects.equals(med.getUserId(), user.userId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "无权修改他人常用药记录");
        }
        med.setDrugId(req.drugId());
        med.setDrugName(req.drugName().trim());
        med.setDosage(req.dosage());
        med.setFrequency(req.frequency());
        med.setStartDate(req.startDate());
        med.setNotes(req.notes());
        if (req.active() != null) {
            med.setActive(req.active());
        }
        return medicationRepository.save(med);
    }

    @Transactional
    public void deleteMedication(UserPrincipal user, Long id) {
        UserMedication med = medicationRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "常用药记录不存在"));
        if (!Objects.equals(med.getUserId(), user.userId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "无权删除他人常用药记录");
        }
        medicationRepository.deleteById(id);
    }

    public List<ConsultationFeedback> listMyFeedbacks(UserPrincipal user) {
        return feedbackRepository.findByUserIdOrderByCreatedAtDesc(user.userId());
    }

    @Transactional
    public ConsultationFeedback submitFeedback(UserPrincipal user, RecordDtos.FeedbackRequest req) {
        int normalizedRating = req.rating() >= 0 ? 1 : -1;
        ConsultationFeedback fb = new ConsultationFeedback();
        fb.setConsultationId(req.consultationId());
        fb.setUserId(user.userId());
        fb.setUsername(user.username());
        fb.setRating(normalizedRating);
        fb.setCategory(req.category().trim().toUpperCase());
        fb.setComment(req.comment());
        fb.setStatus("OPEN");
        ConsultationFeedback saved = feedbackRepository.save(fb);

        String relatedQuestion = req.comment();
        if (req.consultationId() != null) {
            ConsultationLog log = logRepository.findById(req.consultationId()).orElse(null);
            if (log != null) {
                log.setFeedbackRating(normalizedRating);
                logRepository.save(log);
                if (relatedQuestion == null || relatedQuestion.isBlank()) {
                    relatedQuestion = log.getQuestion();
                } else {
                    relatedQuestion = log.getQuestion() + "（用户反馈：" + req.comment().trim() + "）";
                }
            }
        }

        if (("MISSING_DRUG".equalsIgnoreCase(fb.getCategory()) || normalizedRating < 0)
                && relatedQuestion != null && !relatedQuestion.isBlank()) {
            qaService.recordKnowledgeGap(
                    relatedQuestion,
                    "MISSING_DRUG".equalsIgnoreCase(fb.getCategory()) ? "用户反馈缺失药品/说明" : "用户负向反馈待优化",
                    "USER_FEEDBACK",
                    user.username()
            );
        }

        return saved;
    }

    public RecordDtos.ConsultationDetailDto toDetailDto(ConsultationLog c) {
        return new RecordDtos.ConsultationDetailDto(
                c.getId(),
                c.getUserId(),
                c.getUsername(),
                c.getQuestion(),
                c.getSearchMode(),
                c.getAnswer(),
                parseList(c.getMatchedDrugsJson(), new TypeReference<>() {}),
                parseList(c.getCitationsJson(), new TypeReference<>() {}),
                parseList(c.getContraindicationAlertsJson(), new TypeReference<>() {}),
                parseList(c.getInteractionAlertsJson(), new TypeReference<>() {}),
                parseList(c.getPersonalAlertsJson(), new TypeReference<>() {}),
                c.getOutOfScope(),
                c.getOutOfScopeReason(),
                c.getConfidenceScore(),
                c.getLlmMode(),
                c.getModelName(),
                c.getLatencyMs(),
                c.getFeedbackRating(),
                c.getCreatedAt()
        );
    }

    private <T> List<T> parseList(String json, TypeReference<List<T>> typeRef) {
        if (json == null || json.isBlank()) {
            return Collections.emptyList();
        }
        try {
            return objectMapper.readValue(json, typeRef);
        } catch (Exception ex) {
            return Collections.emptyList();
        }
    }
}
