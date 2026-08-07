package com.studybuddy.repository;

import com.studybuddy.entity.NoteChunk;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NoteChunkRepository extends JpaRepository<NoteChunk, Long> {

    List<NoteChunk> findBySubjectId(Long subjectId);

    long countBySubjectId(Long subjectId);

    List<NoteChunk> findBySubjectIdAndEmbeddingIsNull(Long subjectId);

    long countBySubjectIdAndEmbeddingIsNotNull(Long subjectId);
}
