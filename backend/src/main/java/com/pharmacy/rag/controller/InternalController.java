package com.pharmacy.rag.controller;

import com.pharmacy.rag.common.ApiResponse;
import com.pharmacy.rag.common.BusinessException;
import com.pharmacy.rag.dto.QaDtos;
import com.pharmacy.rag.service.RagClientService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/internal")
public class InternalController {

    private final RagClientService ragClientService;
    private final String internalToken;

    public InternalController(
            RagClientService ragClientService,
            @Value("${app.internal-sync-token}") String internalToken
    ) {
        this.ragClientService = ragClientService;
        this.internalToken = internalToken;
    }

    @GetMapping("/drugs/active")
    public ApiResponse<List<QaDtos.RagSyncPayload>> getActiveDrugs(
            @RequestHeader(value = "X-Internal-Token", required = false) String token
    ) {
        if (!internalToken.equals(token)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "无效的内部同步令牌");
        }
        return ApiResponse.ok(ragClientService.buildActivePayloads());
    }
}
