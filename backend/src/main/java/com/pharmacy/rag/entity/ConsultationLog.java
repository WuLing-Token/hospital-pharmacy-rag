package com.pharmacy.rag.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "consultation_log")
public class ConsultationLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(length = 50)
    private String username;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String question;

    @Column(name = "normalized_question", length = 255)
    private String normalizedQuestion;

    @Column(name = "search_mode", length = 20)
    private String searchMode = "AUTO";

    @Column(nullable = false, columnDefinition = "LONGTEXT")
    private String answer;

    @Column(name = "matched_drugs_json", columnDefinition = "TEXT")
    private String matchedDrugsJson;

    @Column(name = "citations_json", columnDefinition = "LONGTEXT")
    private String citationsJson;

    @Column(name = "contraindication_alerts_json", columnDefinition = "LONGTEXT")
    private String contraindicationAlertsJson;

    @Column(name = "interaction_alerts_json", columnDefinition = "LONGTEXT")
    private String interactionAlertsJson;

    @Column(name = "personal_alerts_json", columnDefinition = "TEXT")
    private String personalAlertsJson;

    @Column(name = "out_of_scope", nullable = false)
    private Boolean outOfScope = false;

    @Column(name = "out_of_scope_reason", length = 255)
    private String outOfScopeReason;

    @Column(name = "confidence_score")
    private Double confidenceScore = 0.0;

    @Column(name = "llm_mode", length = 30)
    private String llmMode;

    @Column(name = "model_name", length = 80)
    private String modelName;

    @Column(name = "latency_ms")
    private Integer latencyMs = 0;

    @Column(name = "feedback_rating")
    private Integer feedbackRating;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getQuestion() { return question; }
    public void setQuestion(String question) { this.question = question; }
    public String getNormalizedQuestion() { return normalizedQuestion; }
    public void setNormalizedQuestion(String normalizedQuestion) { this.normalizedQuestion = normalizedQuestion; }
    public String getSearchMode() { return searchMode; }
    public void setSearchMode(String searchMode) { this.searchMode = searchMode; }
    public String getAnswer() { return answer; }
    public void setAnswer(String answer) { this.answer = answer; }
    public String getMatchedDrugsJson() { return matchedDrugsJson; }
    public void setMatchedDrugsJson(String matchedDrugsJson) { this.matchedDrugsJson = matchedDrugsJson; }
    public String getCitationsJson() { return citationsJson; }
    public void setCitationsJson(String citationsJson) { this.citationsJson = citationsJson; }
    public String getContraindicationAlertsJson() { return contraindicationAlertsJson; }
    public void setContraindicationAlertsJson(String contraindicationAlertsJson) { this.contraindicationAlertsJson = contraindicationAlertsJson; }
    public String getInteractionAlertsJson() { return interactionAlertsJson; }
    public void setInteractionAlertsJson(String interactionAlertsJson) { this.interactionAlertsJson = interactionAlertsJson; }
    public String getPersonalAlertsJson() { return personalAlertsJson; }
    public void setPersonalAlertsJson(String personalAlertsJson) { this.personalAlertsJson = personalAlertsJson; }
    public Boolean getOutOfScope() { return outOfScope; }
    public void setOutOfScope(Boolean outOfScope) { this.outOfScope = outOfScope; }
    public String getOutOfScopeReason() { return outOfScopeReason; }
    public void setOutOfScopeReason(String outOfScopeReason) { this.outOfScopeReason = outOfScopeReason; }
    public Double getConfidenceScore() { return confidenceScore; }
    public void setConfidenceScore(Double confidenceScore) { this.confidenceScore = confidenceScore; }
    public String getLlmMode() { return llmMode; }
    public void setLlmMode(String llmMode) { this.llmMode = llmMode; }
    public String getModelName() { return modelName; }
    public void setModelName(String modelName) { this.modelName = modelName; }
    public Integer getLatencyMs() { return latencyMs; }
    public void setLatencyMs(Integer latencyMs) { this.latencyMs = latencyMs; }
    public Integer getFeedbackRating() { return feedbackRating; }
    public void setFeedbackRating(Integer feedbackRating) { this.feedbackRating = feedbackRating; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
