package com.pharmacy.rag.controller;

import com.pharmacy.rag.common.ApiResponse;
import com.pharmacy.rag.dto.DrugDtos;
import com.pharmacy.rag.service.DrugKnowledgeService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {

    private final DrugKnowledgeService knowledgeService;

    public CategoryController(DrugKnowledgeService knowledgeService) {
        this.knowledgeService = knowledgeService;
    }

    @GetMapping
    public ApiResponse<List<DrugDtos.CategoryDto>> list() {
        return ApiResponse.ok(knowledgeService.listCategories());
    }

    @PostMapping
    public ApiResponse<DrugDtos.CategoryDto> create(@Valid @RequestBody DrugDtos.CategoryRequest req) {
        return ApiResponse.ok(knowledgeService.createCategory(req));
    }

    @PutMapping("/{id}")
    public ApiResponse<DrugDtos.CategoryDto> update(
            @PathVariable Long id,
            @Valid @RequestBody DrugDtos.CategoryRequest req
    ) {
        return ApiResponse.ok(knowledgeService.updateCategory(id, req));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        knowledgeService.deleteCategory(id);
        return ApiResponse.ok(null);
    }
}
