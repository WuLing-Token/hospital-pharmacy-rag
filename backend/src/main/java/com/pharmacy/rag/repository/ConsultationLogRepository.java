package com.pharmacy.rag.repository;

import com.pharmacy.rag.entity.ConsultationLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ConsultationLogRepository extends JpaRepository<ConsultationLog, Long> {
    List<ConsultationLog> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<ConsultationLog> findAllByOrderByCreatedAtDesc();
}
