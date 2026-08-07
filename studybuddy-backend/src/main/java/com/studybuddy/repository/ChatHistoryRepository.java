package com.studybuddy.repository;

import com.studybuddy.entity.ChatHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ChatHistoryRepository extends JpaRepository<ChatHistory, Long> {

    List<ChatHistory> findBySubjectIdOrderByCreatedAtAsc(Long subjectId);

    void deleteBySubjectId(Long subjectId);
}
