import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import './StudentProfileButton.css';

function getStudentName(student) {
  const fullName = [student?.first_name, student?.last_name]
    .map((name) => name?.trim())
    .filter(Boolean)
    .join(' ');

  return fullName || student?.display_name || 'Vardas nenurodytas';
}

export default function StudentProfileButton({ student }) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef(null);
  const closeButtonRef = useRef(null);
  const name = getStudentName(student);
  const studyDetails = [
    student?.study_or_profession?.trim(),
    student?.study_year ? `${student.study_year} kursas` : '',
  ]
    .filter(Boolean)
    .join(' — ') || 'Nenurodyta';

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const previouslyFocusedElement = document.activeElement;
    const triggerElement = triggerRef.current;
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (triggerElement?.isConnected) {
        triggerElement.focus();
      } else if (previouslyFocusedElement instanceof HTMLElement) {
        previouslyFocusedElement.focus();
      }
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={triggerRef}
        className="student-profile-trigger"
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setIsOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        {student?.avatar_url ? (
          <img className="student-profile-trigger-avatar" src={student.avatar_url} alt="" />
        ) : (
          <span className="student-profile-trigger-avatar student-profile-trigger-fallback">
            {name.charAt(0).toUpperCase()}
          </span>
        )}
        <span>{name}</span>
      </button>

      {isOpen && createPortal(
        <div
          className="student-profile-overlay"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsOpen(false);
            }
          }}
        >
          <section
            className="student-profile-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-profile-name"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              ref={closeButtonRef}
              className="student-profile-close"
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Uždaryti profilį"
            >
              ×
            </button>

            <div className="student-profile-cover">
              {student?.cover_image_url && (
                <img
                  className="student-profile-cover-image"
                  src={student.cover_image_url}
                  alt=""
                />
              )}
              {student?.avatar_url ? (
                <img
                  className="student-profile-dialog-avatar"
                  src={student.avatar_url}
                  alt=""
                />
              ) : (
                <span className="student-profile-dialog-avatar student-profile-trigger-fallback">
                  {name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>

            <h2 id="student-profile-name">{name}</h2>
            {student?.is_admin && (
              <span className="student-profile-admin-badge">
                Administratorius
              </span>
            )}

            <dl className="student-profile-details">
              <div>
                <dt>Mokymosi įstaiga</dt>
                <dd>{student?.school || 'Nenurodyta'}</dd>
              </div>
              <div>
                <dt>Studijos arba profesija</dt>
                <dd>{studyDetails}</dd>
              </div>
              <div>
                <dt>Telefonas</dt>
                <dd>
                  {student?.phone_number ? (
                    <a href={`tel:${student.phone_number}`}>
                      {student.phone_number}
                    </a>
                  ) : 'Nenurodytas'}
                </dd>
              </div>
              <div>
                <dt>El. paštas</dt>
                <dd>
                  {student?.email ? (
                    <a href={`mailto:${student.email}`}>{student.email}</a>
                  ) : 'Nenurodytas'}
                </dd>
              </div>
            </dl>
          </section>
        </div>,
        document.body
      )}
    </>
  );
}
