package com.studybuddy.service;

import com.studybuddy.dto.CreateSubjectRequest;
import com.studybuddy.dto.SubjectResponse;
import com.studybuddy.entity.Subject;
import com.studybuddy.entity.User;
import com.studybuddy.exception.ForbiddenException;
import com.studybuddy.exception.NotFoundException;
import com.studybuddy.repository.NoteChunkRepository;
import com.studybuddy.repository.SubjectRepository;
import com.studybuddy.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class SubjectService {

    private final SubjectRepository subjectRepository;
    private final NoteChunkRepository noteChunkRepository;
    private final CurrentUserService currentUserService;

    public SubjectResponse create(CreateSubjectRequest request) {
        User user = currentUserService.getCurrentUser();

        if (subjectRepository.existsByUserIdAndNameIgnoreCase(user.getId(), request.getName())) {
            throw new IllegalArgumentException("You already have a subject with this name");
        }

        Subject subject = new Subject();
        subject.setName(request.getName());
        subject.setUser(user);

        Subject saved = subjectRepository.save(subject);
        return toResponse(saved, 0, 0);
    }

    public List<SubjectResponse> listForCurrentUser() {
        User user = currentUserService.getCurrentUser();

        return subjectRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(subject -> toResponse(subject,
                        noteChunkRepository.countBySubjectId(subject.getId()),
                        noteChunkRepository.countBySubjectIdAndEmbeddingIsNotNull(subject.getId())))
                .toList();
    }

    public void delete(Long subjectId) {
        Subject subject = getOwnedSubjectOrThrow(subjectId);
        subjectRepository.delete(subject);
    }

    // The whole multi-tenancy story for the app: every notes/chat request in
    // later phases loads its subject through here so users can never touch
    // data that isn't theirs. 404 for "doesn't exist", 403 for "not yours" -
    // the distinction is deliberate, not an accident of how the query is written.
    public Subject getOwnedSubjectOrThrow(Long subjectId) {
        Subject subject = subjectRepository.findById(subjectId)
                .orElseThrow(() -> new NotFoundException("Subject not found"));

        User currentUser = currentUserService.getCurrentUser();
        if (!subject.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("You do not have access to this subject");
        }

        return subject;
    }

    private SubjectResponse toResponse(Subject subject, long chunkCount, long embeddedCount) {
        return new SubjectResponse(subject.getId(), subject.getName(), subject.getCreatedAt(), chunkCount, embeddedCount);
    }
}
