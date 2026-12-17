package com.pharmacy.rag.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pharmacy.rag.common.BusinessException;
import com.pharmacy.rag.dto.DrugDtos;
import com.pharmacy.rag.dto.QaDtos;
import com.pharmacy.rag.entity.Drug;
import com.pharmacy.rag.entity.DrugCategory;
import com.pharmacy.rag.entity.DrugVersion;
import com.pharmacy.rag.repository.DrugCategoryRepository;
import com.pharmacy.rag.repository.DrugRepository;
import com.pharmacy.rag.repository.DrugVersionRepository;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class DrugKnowledgeService {

    private final DrugCategoryRepository categoryRepository;
    private final DrugRepository drugRepository;
    private final DrugVersionRepository versionRepository;
    private final RagClientService ragClientService;
    private final ObjectMapper objectMapper;

    public DrugKnowledgeService(
            DrugCategoryRepository categoryRepository,
            DrugRepository drugRepository,
            DrugVersionRepository versionRepository,
            RagClientService ragClientService,
            ObjectMapper objectMapper
    ) {
        this.categoryRepository = categoryRepository;
        this.drugRepository = drugRepository;
        this.versionRepository = versionRepository;
        this.ragClientService = ragClientService;
        this.objectMapper = objectMapper;
    }

    public List<DrugDtos.CategoryDto> listCategories() {
        return categoryRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .map(c -> new DrugDtos.CategoryDto(
                        c.getId(),
                        c.getName(),
                        c.getDescription(),
                        c.getSortOrder(),
                        drugRepository.countByCategoryId(c.getId())
                ))
                .toList();
    }

    @Transactional
    public DrugDtos.CategoryDto createCategory(DrugDtos.CategoryRequest req) {
        if (categoryRepository.existsByName(req.name().trim())) {
            throw new BusinessException("分类名称已存在：" + req.name());
        }
        DrugCategory cat = new DrugCategory();
        cat.setName(req.name().trim());
        cat.setDescription(req.description());
        cat.setSortOrder(req.sortOrder() != null ? req.sortOrder() : 0);
        DrugCategory saved = categoryRepository.save(cat);
        return new DrugDtos.CategoryDto(saved.getId(), saved.getName(), saved.getDescription(), saved.getSortOrder(), 0L);
    }

    @Transactional
    public DrugDtos.CategoryDto updateCategory(Long id, DrugDtos.CategoryRequest req) {
        DrugCategory cat = categoryRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "分类不存在"));
        String trimmed = req.name().trim();
        categoryRepository.findByName(trimmed).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new BusinessException("分类名称已存在：" + trimmed);
            }
        });
        cat.setName(trimmed);
        cat.setDescription(req.description());
        if (req.sortOrder() != null) {
            cat.setSortOrder(req.sortOrder());
        }
        DrugCategory saved = categoryRepository.save(cat);
        ragClientService.syncAllActiveDrugs();
        return new DrugDtos.CategoryDto(
                saved.getId(), saved.getName(), saved.getDescription(), saved.getSortOrder(),
                drugRepository.countByCategoryId(saved.getId())
        );
    }

    @Transactional
    public void deleteCategory(Long id) {
        if (!categoryRepository.existsById(id)) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "分类不存在");
        }
        long count = drugRepository.countByCategoryId(id);
        if (count > 0) {
            throw new BusinessException("该分类下仍有 " + count + " 个药品说明书，请先迁移或删除后再删除分类");
        }
        categoryRepository.deleteById(id);
    }

    public Map<String, Object> listDrugs(String keyword, Long categoryId, String status, String rxType, int page, int size) {
        Map<Long, String> catMap = categoryRepository.findAll().stream()
                .collect(Collectors.toMap(DrugCategory::getId, DrugCategory::getName, (a, b) -> a));

        String kw = keyword == null ? "" : keyword.trim().toLowerCase();
        List<DrugDtos.DrugDto> filtered = drugRepository.findAllByOrderByUpdatedAtDesc().stream()
                .filter(d -> categoryId == null || Objects.equals(d.getCategoryId(), categoryId))
                .filter(d -> status == null || status.isBlank() || status.equalsIgnoreCase(d.getStatus()))
                .filter(d -> rxType == null || rxType.isBlank() || rxType.equalsIgnoreCase(d.getRxType()))
                .filter(d -> kw.isEmpty()
                        || containsIgnoreCase(d.getGenericName(), kw)
                        || containsIgnoreCase(d.getBrandName(), kw)
                        || containsIgnoreCase(d.getAliases(), kw)
                        || containsIgnoreCase(d.getIndications(), kw)
                        || containsIgnoreCase(d.getApprovalNo(), kw))
                .map(d -> toDto(d, catMap.getOrDefault(d.getCategoryId(), "未分类")))
                .toList();

        int safePage = Math.max(page, 1);
        int safeSize = Math.max(1, Math.min(size, 100));
        int total = filtered.size();
        int fromIndex = Math.min((safePage - 1) * safeSize, total);
        int toIndex = Math.min(fromIndex + safeSize, total);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", filtered.subList(fromIndex, toIndex));
        result.put("total", total);
        result.put("page", safePage);
        result.put("size", safeSize);
        return result;
    }

    public DrugDtos.DrugDto getDrug(Long id) {
        Drug drug = drugRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "药品说明书不存在"));
        String catName = categoryRepository.findById(drug.getCategoryId())
                .map(DrugCategory::getName).orElse("未分类");
        return toDto(drug, catName);
    }

    @Transactional
    public DrugDtos.DrugDto createDrug(DrugDtos.DrugRequest req, String operator) {
        DrugCategory cat = categoryRepository.findById(req.categoryId())
                .orElseThrow(() -> new BusinessException("所选药品分类不存在"));

        Drug drug = new Drug();
        applyRequest(drug, req);
        drug.setCurrentVersion(1);
        drug.setUpdatedBy(operator);
        Drug saved = drugRepository.save(drug);

        String summary = (req.changeSummary() == null || req.changeSummary().isBlank())
                ? "首次结构化录入药品说明书"
                : req.changeSummary().trim();
        saveVersionSnapshot(saved, summary, operator);
        ragClientService.upsertDrug(saved, cat.getName());
        return toDto(saved, cat.getName());
    }

    @Transactional
    public DrugDtos.DrugDto updateDrug(Long id, DrugDtos.DrugRequest req, String operator) {
        Drug drug = drugRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "药品说明书不存在"));
        DrugCategory cat = categoryRepository.findById(req.categoryId())
                .orElseThrow(() -> new BusinessException("所选药品分类不存在"));

        applyRequest(drug, req);
        drug.setCurrentVersion(drug.getCurrentVersion() + 1);
        drug.setUpdatedBy(operator);
        Drug saved = drugRepository.save(drug);

        String summary = (req.changeSummary() == null || req.changeSummary().isBlank())
                ? "修订说明书内容（v" + saved.getCurrentVersion() + "）"
                : req.changeSummary().trim();
        saveVersionSnapshot(saved, summary, operator);
        ragClientService.upsertDrug(saved, cat.getName());
        return toDto(saved, cat.getName());
    }

    @Transactional
    public void deleteDrug(Long id) {
        if (!drugRepository.existsById(id)) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "药品说明书不存在");
        }
        versionRepository.deleteByDrugId(id);
        drugRepository.deleteById(id);
        ragClientService.deleteDrug(id);
    }

    public List<DrugDtos.DrugVersionDto> listVersions(Long drugId) {
        if (!drugRepository.existsById(drugId)) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "药品说明书不存在");
        }
        return versionRepository.findByDrugIdOrderByVersionNoDesc(drugId).stream()
                .map(v -> new DrugDtos.DrugVersionDto(
                        v.getId(), v.getDrugId(), v.getVersionNo(),
                        v.getChangeSummary(), v.getOperator(), v.getSnapshotJson(), v.getCreatedAt()
                ))
                .toList();
    }

    @Transactional
    public DrugDtos.DrugDto rollbackVersion(Long drugId, Long versionId, String operator) {
        Drug drug = drugRepository.findById(drugId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "药品说明书不存在"));
        DrugVersion target = versionRepository.findById(versionId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "历史版本不存在"));
        if (!Objects.equals(target.getDrugId(), drugId)) {
            throw new BusinessException("版本记录与目标药品不匹配");
        }

        try {
            Map<String, Object> snap = objectMapper.readValue(target.getSnapshotJson(), new TypeReference<>() {});
            if (snap.get("categoryId") instanceof Number n) {
                long catId = n.longValue();
                if (categoryRepository.existsById(catId)) {
                    drug.setCategoryId(catId);
                }
            }
            drug.setGenericName(strVal(snap.get("genericName"), drug.getGenericName()));
            drug.setBrandName(strVal(snap.get("brandName"), ""));
            drug.setApprovalNo(strVal(snap.get("approvalNo"), ""));
            drug.setDosageForm(strVal(snap.get("dosageForm"), ""));
            drug.setSpecification(strVal(snap.get("specification"), ""));
            drug.setManufacturer(strVal(snap.get("manufacturer"), ""));
            drug.setRxType(strVal(snap.get("rxType"), "RX"));
            drug.setAliases(strVal(snap.get("aliases"), ""));
            drug.setIndications(strVal(snap.get("indications"), ""));
            drug.setDosageUsage(strVal(snap.get("dosageUsage"), ""));
            drug.setContraindications(strVal(snap.get("contraindications"), ""));
            drug.setAdverseReactions(strVal(snap.get("adverseReactions"), ""));
            drug.setPrecautions(strVal(snap.get("precautions"), ""));
            drug.setInteractions(strVal(snap.get("interactions"), ""));
            drug.setStorage(strVal(snap.get("storage"), ""));
            drug.setStatus(strVal(snap.get("status"), "ACTIVE"));
        } catch (Exception ex) {
            throw new BusinessException("解析版本快照失败：" + ex.getMessage());
        }

        drug.setCurrentVersion(drug.getCurrentVersion() + 1);
        drug.setUpdatedBy(operator);
        Drug saved = drugRepository.save(drug);
        saveVersionSnapshot(saved, "回滚至历史版本 v" + target.getVersionNo(), operator);

        String catName = categoryRepository.findById(saved.getCategoryId())
                .map(DrugCategory::getName).orElse("未分类");
        ragClientService.upsertDrug(saved, catName);
        return toDto(saved, catName);
    }

    public List<QaDtos.CitationDto> getDrugChunks(Long drugId) {
        if (!drugRepository.existsById(drugId)) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "药品说明书不存在");
        }
        return ragClientService.getDrugChunks(drugId);
    }

    public String buildSnapshotJson(Drug drug) {
        try {
            Map<String, Object> snap = new LinkedHashMap<>();
            snap.put("categoryId", drug.getCategoryId());
            snap.put("genericName", drug.getGenericName());
            snap.put("brandName", drug.getBrandName());
            snap.put("approvalNo", drug.getApprovalNo());
            snap.put("dosageForm", drug.getDosageForm());
            snap.put("specification", drug.getSpecification());
            snap.put("manufacturer", drug.getManufacturer());
            snap.put("rxType", drug.getRxType());
            snap.put("aliases", drug.getAliases());
            snap.put("indications", drug.getIndications());
            snap.put("dosageUsage", drug.getDosageUsage());
            snap.put("contraindications", drug.getContraindications());
            snap.put("adverseReactions", drug.getAdverseReactions());
            snap.put("precautions", drug.getPrecautions());
            snap.put("interactions", drug.getInteractions());
            snap.put("storage", drug.getStorage());
            snap.put("status", drug.getStatus());
            return objectMapper.writeValueAsString(snap);
        } catch (Exception ex) {
            throw new BusinessException("生成版本快照失败：" + ex.getMessage());
        }
    }

    private void saveVersionSnapshot(Drug drug, String summary, String operator) {
        DrugVersion version = new DrugVersion();
        version.setDrugId(drug.getId());
        version.setVersionNo(drug.getCurrentVersion());
        version.setChangeSummary(summary);
        version.setOperator(operator);
        version.setSnapshotJson(buildSnapshotJson(drug));
        versionRepository.save(version);
    }

    private void applyRequest(Drug drug, DrugDtos.DrugRequest req) {
        drug.setCategoryId(req.categoryId());
        drug.setGenericName(req.genericName().trim());
        drug.setBrandName(trimOrEmpty(req.brandName()));
        drug.setApprovalNo(trimOrEmpty(req.approvalNo()));
        drug.setDosageForm(trimOrEmpty(req.dosageForm()));
        drug.setSpecification(trimOrEmpty(req.specification()));
        drug.setManufacturer(trimOrEmpty(req.manufacturer()));
        drug.setRxType(req.rxType() == null || req.rxType().isBlank() ? "RX" : req.rxType().trim().toUpperCase());
        drug.setAliases(trimOrEmpty(req.aliases()));
        drug.setIndications(req.indications().trim());
        drug.setDosageUsage(req.dosageUsage().trim());
        drug.setContraindications(req.contraindications().trim());
        drug.setAdverseReactions(req.adverseReactions().trim());
        drug.setPrecautions(req.precautions().trim());
        drug.setInteractions(trimOrEmpty(req.interactions()));
        drug.setStorage(trimOrEmpty(req.storage()));
        drug.setStatus(req.status() == null || req.status().isBlank() ? "ACTIVE" : req.status().trim().toUpperCase());
    }

    private DrugDtos.DrugDto toDto(Drug d, String catName) {
        return new DrugDtos.DrugDto(
                d.getId(), d.getCategoryId(), catName, d.getGenericName(), d.getBrandName(),
                d.getApprovalNo(), d.getDosageForm(), d.getSpecification(), d.getManufacturer(),
                d.getRxType(), d.getAliases(), d.getIndications(), d.getDosageUsage(),
                d.getContraindications(), d.getAdverseReactions(), d.getPrecautions(),
                d.getInteractions(), d.getStorage(), d.getStatus(), d.getCurrentVersion(),
                d.getUpdatedBy(), d.getCreatedAt(), d.getUpdatedAt()
        );
    }

    private static boolean containsIgnoreCase(String text, String kw) {
        return text != null && text.toLowerCase().contains(kw);
    }

    private static String trimOrEmpty(String s) {
        return s == null ? "" : s.trim();
    }

    private static String strVal(Object obj, String fallback) {
        return obj == null ? fallback : String.valueOf(obj);
    }
}
