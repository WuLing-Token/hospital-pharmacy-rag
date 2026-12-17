package com.pharmacy.rag.controller;

import com.pharmacy.rag.common.ApiResponse;
import com.pharmacy.rag.dto.QaDtos;
import com.pharmacy.rag.repository.DrugRepository;
import com.pharmacy.rag.service.RagClientService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final RagClientService ragClientService;
    private final DrugRepository drugRepository;

    public HealthController(RagClientService ragClientService, DrugRepository drugRepository) {
        this.ragClientService = ragClientService;
        this.drugRepository = drugRepository;
    }

    @GetMapping
    public ApiResponse<Map<String, Object>> health() {
        QaDtos.AiHealthDto aiHealth = ragClientService.getHealth();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("backend", "UP");
        data.put("activeDrugCount", drugRepository.countByStatus("ACTIVE"));
        data.put("aiService", aiHealth);
        return ApiResponse.ok(data);
    }
}
