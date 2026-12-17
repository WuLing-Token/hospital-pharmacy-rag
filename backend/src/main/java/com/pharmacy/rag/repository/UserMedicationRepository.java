package com.pharmacy.rag.repository;

import com.pharmacy.rag.entity.UserMedication;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserMedicationRepository extends JpaRepository<UserMedication, Long> {
    List<UserMedication> findByUserIdOrderByActiveDescCreatedAtDesc(Long userId);
    List<UserMedication> findByUserIdAndActiveTrueOrderByCreatedAtDesc(Long userId);
}
