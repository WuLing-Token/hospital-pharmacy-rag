package com.pharmacy.rag.repository;

import com.pharmacy.rag.entity.Drug;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DrugRepository extends JpaRepository<Drug, Long> {
    List<Drug> findByStatusOrderByUpdatedAtDesc(String status);
    List<Drug> findAllByOrderByUpdatedAtDesc();
    long countByCategoryId(Long categoryId);
    long countByStatus(String status);
}
