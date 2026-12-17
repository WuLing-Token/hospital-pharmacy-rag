package com.pharmacy.rag.repository;

import com.pharmacy.rag.entity.ConsultationFeedback;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ConsultationFeedbackRepository extends JpaRepository<ConsultationFeedback, Long> {
    List<ConsultationFeedback> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<ConsultationFeedback> findAllByOrderByCreatedAtDesc();
}
