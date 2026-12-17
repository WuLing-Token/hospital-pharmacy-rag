package com.pharmacy.rag.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pharmacy.rag.common.BusinessException;
import com.pharmacy.rag.dto.QaDtos;
import com.pharmacy.rag.dto.RecordDtos;
import com.pharmacy.rag.entity.*;
import com.pharmacy.rag.repository.*;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class OpsService {

    private final ConsultationLogRepository logRepository;
    private final DrugRepository drugRepository;
    private final DrugCategoryRepository categoryRepository;
    private final KnowledgeGapRepository gapRepository;
    private final ConsultationFeedbackRepository feedbackRepository;
    private final RecordService recordService;
    private final QaService qaService;
    private final ObjectMapper objectMapper;

    public OpsService(
            ConsultationLogRepository logRepository,
            DrugRepository drugRepository,
            DrugCategoryRepository categoryRepository,
            KnowledgeGapRepository gapRepository,
            ConsultationFeedbackRepository feedbackRepository,
            RecordService recordService,
            QaService qaService,
            ObjectMapper objectMapper
    ) {
        this.logRepository = logRepository;
        this.drugRepository = drugRepository;
        this.categoryRepository = categoryRepository;
        this.gapRepository = gapRepository;
        this.feedbackRepository = feedbackRepository;
        this.recordService = recordService;
        this.qaService = qaService;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> getOverview(int days) {
        int windowDays = Math.max(3, Math.min(days, 30));
        List<ConsultationLog> allLogs = logRepository.findAllByOrderByCreatedAtDesc();
        LocalDate today = LocalDate.now();

        long totalConsultations = allLogs.size();
        long todayConsultations = allLogs.stream()
                .filter(l -> l.getCreatedAt() != null && l.getCreatedAt().toLocalDate().equals(today))
                .count();
        long outOfScopeCount = allLogs.stream()
                .filter(l -> Boolean.TRUE.equals(l.getOutOfScope()))
                .count();
        double outOfScopeRate = totalConsultations == 0 ? 0.0
                : Math.round((outOfScopeCount * 1000.0) / totalConsultations) / 10.0;

        long positiveCount = allLogs.stream().filter(l -> Integer.valueOf(1).equals(l.getFeedbackRating())).count();
        long ratedCount = allLogs.stream().filter(l -> l.getFeedbackRating() != null).count();
        double satisfactionRate = ratedCount == 0 ? 100.0
                : Math.round((positiveCount * 1000.0) / ratedCount) / 10.0;

        long activeDrugCount = drugRepository.countByStatus("ACTIVE");
        long totalDrugCount = drugRepository.count();
        long pendingGapCount = gapRepository.countByStatus("PENDING");
        long openFeedbackCount = feedbackRepository.findAll().stream()
                .filter(f -> "OPEN".equalsIgnoreCase(f.getStatus())).count();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalConsultations", totalConsultations);
        summary.put("todayConsultations", todayConsultations);
        summary.put("activeDrugCount", activeDrugCount);
        summary.put("totalDrugCount", totalDrugCount);
        summary.put("pendingGapCount", pendingGapCount);
        summary.put("openFeedbackCount", openFeedbackCount);
        summary.put("outOfScopeCount", outOfScopeCount);
        summary.put("outOfScopeRate", outOfScopeRate);
        summary.put("satisfactionRate", satisfactionRate);

        // 近 N 天趋势
        List<Map<String, Object>> trend = new ArrayList<>();
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MM-dd");
        for (int i = windowDays - 1; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            long count = allLogs.stream()
                    .filter(l -> l.getCreatedAt() != null && l.getCreatedAt().toLocalDate().equals(day))
                    .count();
            long oos = allLogs.stream()
                    .filter(l -> l.getCreatedAt() != null && l.getCreatedAt().toLocalDate().equals(day)
                            && Boolean.TRUE.equals(l.getOutOfScope()))
                    .count();
            Map<String, Object> pt = new LinkedHashMap<>();
            pt.put("date", day.format(fmt));
            pt.put("total", count);
            pt.put("outOfScope", oos);
            trend.add(pt);
        }

        // 高频问题 Top 10
        Map<String, List<ConsultationLog>> byQuestion = allLogs.stream()
                .collect(Collectors.groupingBy(
                        l -> l.getNormalizedQuestion() != null && !l.getNormalizedQuestion().isBlank()
                                ? l.getNormalizedQuestion() : l.getQuestion(),
                        LinkedHashMap::new, Collectors.toList()
                ));
        List<Map<String, Object>> topQuestions = byQuestion.values().stream()
                .map(list -> {
                    ConsultationLog latest = list.get(0);
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("question", latest.getQuestion());
                    item.put("count", list.size());
                    item.put("outOfScope", Boolean.TRUE.equals(latest.getOutOfScope()));
                    item.put("lastAskedAt", latest.getCreatedAt());
                    return item;
                })
                .sorted((a, b) -> Integer.compare((Integer) b.get("count"), (Integer) a.get("count")))
                .limit(10)
                .toList();

        // 高频命中药品 Top 10
        Map<String, Integer> drugHits = new HashMap<>();
        for (ConsultationLog log : allLogs) {
            if (log.getMatchedDrugsJson() == null || log.getMatchedDrugsJson().isBlank()) continue;
            try {
                List<QaDtos.MatchedDrugDto> matched = objectMapper.readValue(
                        log.getMatchedDrugsJson(), new TypeReference<>() {});
                for (QaDtos.MatchedDrugDto m : matched) {
                    if (m.genericName() != null && !m.genericName().isBlank()) {
                        drugHits.merge(m.genericName(), 1, Integer::sum);
                    }
                }
            } catch (Exception ignored) {}
        }
        List<Map<String, Object>> topDrugs = drugHits.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .limit(10)
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("drugName", e.getKey());
                    m.put("count", e.getValue());
                    return m;
                })
                .toList();

        // 分类药品分布
        List<Map<String, Object>> categoryStats = categoryRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .map(cat -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("name", cat.getName());
                    m.put("value", drugRepository.countByCategoryId(cat.getId()));
                    return m;
                })
                .toList();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("summary", summary);
        result.put("trend", trend);
        result.put("topQuestions", topQuestions);
        result.put("topDrugs", topDrugs);
        result.put("categoryStats", categoryStats);
        return result;
    }

    public Map<String, Object> listAuditLogs(String keyword, Boolean outOfScope, Integer feedbackRating, int page, int size) {
        String kw = keyword == null ? "" : keyword.trim().toLowerCase();
        List<RecordDtos.ConsultationDetailDto> filtered = logRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(l -> outOfScope == null || Objects.equals(outOfScope, l.getOutOfScope()))
                .filter(l -> feedbackRating == null || Objects.equals(feedbackRating, l.getFeedbackRating()))
                .filter(l -> kw.isEmpty()
                        || (l.getQuestion() != null && l.getQuestion().toLowerCase().contains(kw))
                        || (l.getUsername() != null && l.getUsername().toLowerCase().contains(kw))
                        || (l.getMatchedDrugsJson() != null && l.getMatchedDrugsJson().toLowerCase().contains(kw)))
                .map(recordService::toDetailDto)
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

    public byte[] exportAuditLogsCsv() {
        List<ConsultationLog> logs = logRepository.findAllByOrderByCreatedAtDesc();
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF');
        sb.append("ID,咨询用户,检索模式,咨询问题,是否超范围,超范围原因,置信度,生成模式,耗时(ms),用户评分,时间\n");
        for (ConsultationLog l : logs) {
            sb.append(l.getId()).append(',')
                    .append(csvCell(l.getUsername())).append(',')
                    .append(csvCell(l.getSearchMode())).append(',')
                    .append(csvCell(l.getQuestion())).append(',')
                    .append(Boolean.TRUE.equals(l.getOutOfScope()) ? "是" : "否").append(',')
                    .append(csvCell(l.getOutOfScopeReason())).append(',')
                    .append(l.getConfidenceScore() == null ? "0" : l.getConfidenceScore()).append(',')
                    .append(csvCell(l.getLlmMode())).append(',')
                    .append(l.getLatencyMs() == null ? 0 : l.getLatencyMs()).append(',')
                    .append(l.getFeedbackRating() == null ? "未评价" : (l.getFeedbackRating() > 0 ? "有帮助" : "待改进")).append(',')
                    .append(csvCell(l.getCreatedAt() != null ? l.getCreatedAt().format(fmt) : ""))
                    .append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    public List<KnowledgeGap> listKnowledgeGaps(String status) {
        List<KnowledgeGap> all = gapRepository.findAllByOrderByHitCountDescUpdatedAtDesc();
        if (status == null || status.isBlank()) {
            return all;
        }
        return all.stream().filter(g -> status.equalsIgnoreCase(g.getStatus())).toList();
    }

    @Transactional
    public KnowledgeGap createKnowledgeGap(RecordDtos.KnowledgeGapRequest req, String operator) {
        qaService.recordKnowledgeGap(req.question(), req.extractedTopic(), "MANUAL", operator);
        return gapRepository.findFirstByQuestionIgnoreCase(req.question().trim())
                .orElseThrow(() -> new BusinessException("保存知识缺失记录失败"));
    }

    @Transactional
    public KnowledgeGap updateKnowledgeGap(Long id, RecordDtos.KnowledgeGapUpdateRequest req) {
        KnowledgeGap gap = gapRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "缺失问题记录不存在"));
        gap.setStatus(req.status().trim().toUpperCase());
        gap.setResolutionNote(req.resolutionNote());
        gap.setUpdatedAt(LocalDateTime.now());
        return gapRepository.save(gap);
    }

    public List<ConsultationFeedback> listAllFeedbacks() {
        return feedbackRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public ConsultationFeedback replyFeedback(Long id, RecordDtos.FeedbackReplyRequest req) {
        ConsultationFeedback fb = feedbackRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "反馈记录不存在"));
        fb.setStatus(req.status().trim().toUpperCase());
        fb.setAdminReply(req.adminReply());
        return feedbackRepository.save(fb);
    }

    private static String csvCell(String text) {
        if (text == null) return "\"\"";
        String cleaned = text.replace("\"", "\"\"").replace("\r", " ").replace("\n", " ");
        return "\"" + cleaned + "\"";
    }
}
