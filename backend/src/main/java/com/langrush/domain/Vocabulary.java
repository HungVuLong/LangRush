package com.langrush.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "vocabulary")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Vocabulary {

    @Id
    @GeneratedValue
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "japanese", nullable = false, length = 200)
    private String japanese;

    @Column(name = "romaji", length = 200)
    private String romaji;

    @Column(name = "english", nullable = false, length = 500)
    private String english;

    @Column(name = "category", nullable = false, length = 50)
    private String category;

    @Column(name = "difficulty", nullable = false, length = 20)
    private String difficulty;

    @Column(name = "question_type", nullable = false, length = 30)
    private String questionType;

    /** Content language of the question itself (e.g. 'ja'). */
    @Column(name = "language", nullable = false, length = 16)
    @Builder.Default
    private String language = "ja";

    /** Explanation shown after answering; never reveals correctness before submission. */
    @Column(name = "explanation", length = 2000)
    private String explanation;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Column(name = "context_sentence_jp", length = 1000)
    private String contextSentenceJp;

    @Column(name = "context_sentence_en", length = 1000)
    private String contextSentenceEn;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "metadata", columnDefinition = "jsonb")
    private String metadata;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}