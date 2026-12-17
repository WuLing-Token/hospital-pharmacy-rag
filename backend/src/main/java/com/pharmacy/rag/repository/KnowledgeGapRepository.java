package com.pharmacy.rag.repository;

import com.pharmacy.rag.entity.KnowledgeGap;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface KnowledgeGapRepository extends JpaRepository<KnowledgeGap, Long> {
    List<KnowledgeGap> findAllByOrderByHitCountDescUpdatedAtDesc();
    Optional<KnowledgeGap> findFirstByQuestionIgnoreCase(String question);
    long countByStatus(String status);
}
