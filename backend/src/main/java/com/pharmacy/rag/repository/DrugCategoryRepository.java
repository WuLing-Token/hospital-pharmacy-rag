package com.pharmacy.rag.repository;

import com.pharmacy.rag.entity.DrugCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DrugCategoryRepository extends JpaRepository<DrugCategory, Long> {
    List<DrugCategory> findAllByOrderBySortOrderAscIdAsc();
    Optional<DrugCategory> findByName(String name);
    boolean existsByName(String name);
}
