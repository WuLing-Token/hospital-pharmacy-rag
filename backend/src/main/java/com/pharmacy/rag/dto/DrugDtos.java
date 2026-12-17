package com.pharmacy.rag.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;

public class DrugDtos {

    public record CategoryRequest(
            @NotBlank(message = "分类名称不能为空") String name,
            String description,
            Integer sortOrder
    ) {}

    public record CategoryDto(
            Long id,
            String name,
            String description,
            Integer sortOrder,
            long drugCount
    ) {}

    public record DrugRequest(
            @NotNull(message = "请选择药品分类") Long categoryId,
            @NotBlank(message = "药品通用名不能为空") String genericName,
            String brandName,
            String approvalNo,
            String dosageForm,
            String specification,
            String manufacturer,
            String rxType,
            String aliases,
            @NotBlank(message = "适应症不能为空") String indications,
            @NotBlank(message = "用法用量不能为空") String dosageUsage,
            @NotBlank(message = "禁忌不能为空") String contraindications,
            @NotBlank(message = "不良反应不能为空") String adverseReactions,
            @NotBlank(message = "注意事项不能为空") String precautions,
            String interactions,
            String storage,
            String status,
            String changeSummary
    ) {}

    public record DrugDto(
            Long id,
            Long categoryId,
            String categoryName,
            String genericName,
            String brandName,
            String approvalNo,
            String dosageForm,
            String specification,
            String manufacturer,
            String rxType,
            String aliases,
            String indications,
            String dosageUsage,
            String contraindications,
            String adverseReactions,
            String precautions,
            String interactions,
            String storage,
            String status,
            Integer currentVersion,
            String updatedBy,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {}

    public record DrugVersionDto(
            Long id,
            Long drugId,
            Integer versionNo,
            String changeSummary,
            String operator,
            String snapshotJson,
            LocalDateTime createdAt
    ) {}
}
