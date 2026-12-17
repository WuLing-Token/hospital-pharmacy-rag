package com.pharmacy.rag.repository;

import com.pharmacy.rag.entity.DrugVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DrugVersionRepository extends JpaRepository<DrugVersion, Long> {
    List<DrugVersion> findByDrugIdOrderByVersionNoDesc(Long drugId);
    void deleteByDrugId(Long drugId);
}
