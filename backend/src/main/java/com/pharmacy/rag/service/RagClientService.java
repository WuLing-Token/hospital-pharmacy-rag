package com.pharmacy.rag.service;

import com.pharmacy.rag.common.BusinessException;
import com.pharmacy.rag.dto.QaDtos;
import com.pharmacy.rag.entity.Drug;
import com.pharmacy.rag.entity.DrugCategory;
import com.pharmacy.rag.repository.DrugCategoryRepository;
import com.pharmacy.rag.repository.DrugRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class RagClientService {

    private static final Logger log = LoggerFactory.getLogger(RagClientService.class);

    private final RestClient aiRestClient;
    private final DrugRepository drugRepository;
    private final DrugCategoryRepository categoryRepository;

    public RagClientService(
            RestClient aiRestClient,
            DrugRepository drugRepository,
            DrugCategoryRepository categoryRepository
    ) {
        this.aiRestClient = aiRestClient;
        this.drugRepository = drugRepository;
        this.categoryRepository = categoryRepository;
    }

    public QaDtos.RagSyncPayload toPayload(Drug drug, String categoryName) {
        return new QaDtos.RagSyncPayload(
                drug.getId(),
                drug.getGenericName(),
                drug.getBrandName(),
                categoryName,
                drug.getDosageForm(),
                drug.getSpecification(),
                drug.getRxType(),
                drug.getAliases(),
                drug.getIndications(),
                drug.getDosageUsage(),
                drug.getContraindications(),
                drug.getAdverseReactions(),
                drug.getPrecautions(),
                drug.getInteractions(),
                drug.getStorage(),
                drug.getCurrentVersion()
        );
    }

    public List<QaDtos.RagSyncPayload> buildActivePayloads() {
        Map<Long, String> catMap = categoryRepository.findAll().stream()
                .collect(Collectors.toMap(DrugCategory::getId, DrugCategory::getName, (a, b) -> a));
        return drugRepository.findByStatusOrderByUpdatedAtDesc("ACTIVE").stream()
                .map(d -> toPayload(d, catMap.getOrDefault(d.getCategoryId(), "")))
                .toList();
    }

    public void syncAllActiveDrugs() {
        try {
            List<QaDtos.RagSyncPayload> payloads = buildActivePayloads();
            aiRestClient.post()
                    .uri("/api/rag/index/sync")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payloads)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Synced {} active drugs to AI RAG service", payloads.size());
        } catch (Exception ex) {
            log.warn("Failed to sync all drugs to AI service (will retry lazily): {}", ex.getMessage());
        }
    }

    public void upsertDrug(Drug drug, String categoryName) {
        try {
            if (!"ACTIVE".equalsIgnoreCase(drug.getStatus())) {
                deleteDrug(drug.getId());
                return;
            }
            aiRestClient.post()
                    .uri("/api/rag/index/drug")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(toPayload(drug, categoryName))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Failed to upsert drug {} to AI index: {}", drug.getId(), ex.getMessage());
        }
    }

    public void deleteDrug(Long drugId) {
        try {
            aiRestClient.delete()
                    .uri("/api/rag/index/drug/{id}", drugId)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Failed to delete drug {} from AI index: {}", drugId, ex.getMessage());
        }
    }

    public List<QaDtos.CitationDto> getDrugChunks(Long drugId) {
        try {
            List<QaDtos.CitationDto> chunks = aiRestClient.get()
                    .uri("/api/rag/chunks/{id}", drugId)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return chunks != null ? chunks : Collections.emptyList();
        } catch (Exception ex) {
            log.warn("Failed to fetch chunks for drug {}: {}", drugId, ex.getMessage());
            return Collections.emptyList();
        }
    }

    public QaDtos.AiAskResponse ask(QaDtos.AiAskPayload payload) {
        try {
            QaDtos.AiAskResponse response = aiRestClient.post()
                    .uri("/api/rag/ask")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(QaDtos.AiAskResponse.class);
            if (response == null) {
                throw new BusinessException(HttpStatus.BAD_GATEWAY, "AI 问答服务返回空响应");
            }
            return response;
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("AI service call failed", ex);
            throw new BusinessException(HttpStatus.BAD_GATEWAY, "AI 检索问答服务暂不可用，请确认 ai-service 已启动");
        }
    }

    public QaDtos.AiHealthDto getHealth() {
        try {
            QaDtos.AiHealthDto health = aiRestClient.get()
                    .uri("/health")
                    .retrieve()
                    .body(QaDtos.AiHealthDto.class);
            return health != null ? health : new QaDtos.AiHealthDto("DOWN", 0, 0, false, "unknown");
        } catch (Exception ex) {
            return new QaDtos.AiHealthDto("DOWN", 0, 0, false, "unavailable");
        }
    }
}
