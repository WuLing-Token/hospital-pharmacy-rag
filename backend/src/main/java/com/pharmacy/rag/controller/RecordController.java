package com.pharmacy.rag.controller;

import com.pharmacy.rag.common.ApiResponse;
import com.pharmacy.rag.dto.RecordDtos;
import com.pharmacy.rag.entity.ConsultationFeedback;
import com.pharmacy.rag.entity.UserMedication;
import com.pharmacy.rag.security.UserPrincipal;
import com.pharmacy.rag.service.RecordService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/records")
public class RecordController {

    private final RecordService recordService;

    public RecordController(RecordService recordService) {
        this.recordService = recordService;
    }

    @GetMapping("/consultations")
    public ApiResponse<Map<String, Object>> listConsultations(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return ApiResponse.ok(recordService.listConsultations(principal, keyword, page, size));
    }

    @DeleteMapping("/consultations/{id}")
    public ApiResponse<Void> deleteConsultation(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        recordService.deleteConsultation(principal, id);
        return ApiResponse.ok(null);
    }

    @GetMapping("/medications")
    public ApiResponse<List<UserMedication>> listMedications(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(recordService.listMedications(principal));
    }

    @PostMapping("/medications")
    public ApiResponse<UserMedication> createMedication(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody RecordDtos.MedicationRequest req
    ) {
        return ApiResponse.ok(recordService.createMedication(principal, req));
    }

    @PutMapping("/medications/{id}")
    public ApiResponse<UserMedication> updateMedication(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody RecordDtos.MedicationRequest req
    ) {
        return ApiResponse.ok(recordService.updateMedication(principal, id, req));
    }

    @DeleteMapping("/medications/{id}")
    public ApiResponse<Void> deleteMedication(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        recordService.deleteMedication(principal, id);
        return ApiResponse.ok(null);
    }

    @GetMapping("/feedbacks")
    public ApiResponse<List<ConsultationFeedback>> listFeedbacks(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(recordService.listMyFeedbacks(principal));
    }

    @PostMapping("/feedbacks")
    public ApiResponse<ConsultationFeedback> submitFeedback(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody RecordDtos.FeedbackRequest req
    ) {
        return ApiResponse.ok(recordService.submitFeedback(principal, req));
    }
}
