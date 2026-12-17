package com.pharmacy.rag.controller;

import com.pharmacy.rag.common.ApiResponse;
import com.pharmacy.rag.dto.QaDtos;
import com.pharmacy.rag.security.UserPrincipal;
import com.pharmacy.rag.service.QaService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/qa")
public class QaController {

    private final QaService qaService;

    public QaController(QaService qaService) {
        this.qaService = qaService;
    }

    @PostMapping("/ask")
    public ApiResponse<QaDtos.QaAnswerDto> ask(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody QaDtos.QaAskRequest req
    ) {
        return ApiResponse.ok(qaService.ask(principal, req));
    }
}
