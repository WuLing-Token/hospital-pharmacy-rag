package com.pharmacy.rag.controller;

import com.pharmacy.rag.common.ApiResponse;
import com.pharmacy.rag.dto.RecordDtos;
import com.pharmacy.rag.entity.ConsultationFeedback;
import com.pharmacy.rag.entity.KnowledgeGap;
import com.pharmacy.rag.security.UserPrincipal;
import com.pharmacy.rag.service.OpsService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ops")
public class OpsController {

    private final OpsService opsService;

    public OpsController(OpsService opsService) {
        this.opsService = opsService;
    }

    @GetMapping("/overview")
    public ApiResponse<Map<String, Object>> overview(@RequestParam(defaultValue = "7") int days) {
        return ApiResponse.ok(opsService.getOverview(days));
    }

    @GetMapping("/audit-logs")
    public ApiResponse<Map<String, Object>> auditLogs(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Boolean outOfScope,
            @RequestParam(required = false) Integer feedbackRating,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return ApiResponse.ok(opsService.listAuditLogs(keyword, outOfScope, feedbackRating, page, size));
    }

    @GetMapping("/audit-logs/export")
    public ResponseEntity<byte[]> exportAuditLogs() {
        byte[] csv = opsService.exportAuditLogsCsv();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"pharmacy_audit_logs.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csv);
    }

    @GetMapping("/knowledge-gaps")
    public ApiResponse<List<KnowledgeGap>> knowledgeGaps(@RequestParam(required = false) String status) {
        return ApiResponse.ok(opsService.listKnowledgeGaps(status));
    }

    @PostMapping("/knowledge-gaps")
    public ApiResponse<KnowledgeGap> createKnowledgeGap(
            @Valid @RequestBody RecordDtos.KnowledgeGapRequest req,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(opsService.createKnowledgeGap(req, principal.username()));
    }

    @PutMapping("/knowledge-gaps/{id}")
    public ApiResponse<KnowledgeGap> updateKnowledgeGap(
            @PathVariable Long id,
            @Valid @RequestBody RecordDtos.KnowledgeGapUpdateRequest req
    ) {
        return ApiResponse.ok(opsService.updateKnowledgeGap(id, req));
    }

    @GetMapping("/feedbacks")
    public ApiResponse<List<ConsultationFeedback>> listAllFeedbacks() {
        return ApiResponse.ok(opsService.listAllFeedbacks());
    }

    @PutMapping("/feedbacks/{id}")
    public ApiResponse<ConsultationFeedback> replyFeedback(
            @PathVariable Long id,
            @Valid @RequestBody RecordDtos.FeedbackReplyRequest req
    ) {
        return ApiResponse.ok(opsService.replyFeedback(id, req));
    }
}
