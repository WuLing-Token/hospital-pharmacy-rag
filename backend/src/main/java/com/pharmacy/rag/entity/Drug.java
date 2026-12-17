package com.pharmacy.rag.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "drug")
public class Drug {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "category_id", nullable = false)
    private Long categoryId;

    @Column(name = "generic_name", nullable = false, length = 120)
    private String genericName;

    @Column(name = "brand_name", length = 120)
    private String brandName;

    @Column(name = "approval_no", length = 80)
    private String approvalNo;

    @Column(name = "dosage_form", length = 80)
    private String dosageForm;

    @Column(length = 120)
    private String specification;

    @Column(length = 150)
    private String manufacturer;

    @Column(name = "rx_type", nullable = false, length = 20)
    private String rxType = "RX";

    @Column(length = 255)
    private String aliases;

    @Column(columnDefinition = "TEXT")
    private String indications;

    @Column(name = "dosage_usage", columnDefinition = "TEXT")
    private String dosageUsage;

    @Column(columnDefinition = "TEXT")
    private String contraindications;

    @Column(name = "adverse_reactions", columnDefinition = "TEXT")
    private String adverseReactions;

    @Column(columnDefinition = "TEXT")
    private String precautions;

    @Column(columnDefinition = "TEXT")
    private String interactions;

    @Column(columnDefinition = "TEXT")
    private String storage;

    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";

    @Column(name = "current_version", nullable = false)
    private Integer currentVersion = 1;

    @Column(name = "updated_by", length = 60)
    private String updatedBy;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getCategoryId() { return categoryId; }
    public void setCategoryId(Long categoryId) { this.categoryId = categoryId; }
    public String getGenericName() { return genericName; }
    public void setGenericName(String genericName) { this.genericName = genericName; }
    public String getBrandName() { return brandName; }
    public void setBrandName(String brandName) { this.brandName = brandName; }
    public String getApprovalNo() { return approvalNo; }
    public void setApprovalNo(String approvalNo) { this.approvalNo = approvalNo; }
    public String getDosageForm() { return dosageForm; }
    public void setDosageForm(String dosageForm) { this.dosageForm = dosageForm; }
    public String getSpecification() { return specification; }
    public void setSpecification(String specification) { this.specification = specification; }
    public String getManufacturer() { return manufacturer; }
    public void setManufacturer(String manufacturer) { this.manufacturer = manufacturer; }
    public String getRxType() { return rxType; }
    public void setRxType(String rxType) { this.rxType = rxType; }
    public String getAliases() { return aliases; }
    public void setAliases(String aliases) { this.aliases = aliases; }
    public String getIndications() { return indications; }
    public void setIndications(String indications) { this.indications = indications; }
    public String getDosageUsage() { return dosageUsage; }
    public void setDosageUsage(String dosageUsage) { this.dosageUsage = dosageUsage; }
    public String getContraindications() { return contraindications; }
    public void setContraindications(String contraindications) { this.contraindications = contraindications; }
    public String getAdverseReactions() { return adverseReactions; }
    public void setAdverseReactions(String adverseReactions) { this.adverseReactions = adverseReactions; }
    public String getPrecautions() { return precautions; }
    public void setPrecautions(String precautions) { this.precautions = precautions; }
    public String getInteractions() { return interactions; }
    public void setInteractions(String interactions) { this.interactions = interactions; }
    public String getStorage() { return storage; }
    public void setStorage(String storage) { this.storage = storage; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Integer getCurrentVersion() { return currentVersion; }
    public void setCurrentVersion(Integer currentVersion) { this.currentVersion = currentVersion; }
    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
