package com.pharmacy.rag.controller;

import com.pharmacy.rag.common.ApiResponse;
import com.pharmacy.rag.dto.DrugDtos;
import com.pharmacy.rag.dto.QaDtos;
import com.pharmacy.rag.security.UserPrincipal;
import com.pharmacy.rag.service.DrugKnowledgeService;
import com.pharmacy.rag.service.RagClientService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/drugs")
public class DrugController {

    private final DrugKnowledgeService knowledgeService;
    private final RagClientService ragClientService;

    public DrugController(DrugKnowledgeService knowledgeService, RagClientService ragClientService) {
        this.knowledgeService = knowledgeService;
        this.ragClientService = ragClientService;
    }

    @GetMapping
    public ApiResponse<Map<String, Object>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String rxType,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return ApiResponse.ok(knowledgeService.listDrugs(keyword, categoryId, status, rxType, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<DrugDtos.DrugDto> detail(@PathVariable Long id) {
        return ApiResponse.ok(knowledgeService.getDrug(id));
    }

    @PostMapping
    public ApiResponse<DrugDtos.DrugDto> create(
            @Valid @RequestBody DrugDtos.DrugRequest req,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(knowledgeService.createDrug(req, principal.displayName()));
    }

    @PutMapping("/{id}")
    public ApiResponse<DrugDtos.DrugDto> update(
            @PathVariable Long id,
            @Valid @RequestBody DrugDtos.DrugRequest req,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(knowledgeService.updateDrug(id, req, principal.displayName()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        knowledgeService.deleteDrug(id);
        return ApiResponse.ok(null);
    }

    @GetMapping("/{id}/versions")
    public ApiResponse<List<DrugDtos.DrugVersionDto>> versions(@PathVariable Long id) {
        return ApiResponse.ok(knowledgeService.listVersions(id));
    }

    @PostMapping("/{id}/versions/{versionId}/rollback")
    public ApiResponse<DrugDtos.DrugDto> rollback(
            @PathVariable Long id,
            @PathVariable Long versionId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(knowledgeService.rollbackVersion(id, versionId, principal.displayName()));
    }

    @GetMapping("/{id}/chunks")
    public ApiResponse<List<QaDtos.CitationDto>> chunks(@PathVariable Long id) {
        return ApiResponse.ok(knowledgeService.getDrugChunks(id));
    }

    @PostMapping("/sync-index")
    public ApiResponse<QaDtos.AiHealthDto> syncIndex() {
        ragClientService.syncAllActiveDrugs();
        return ApiResponse.ok(ragClientService.getHealth());
    }
}
