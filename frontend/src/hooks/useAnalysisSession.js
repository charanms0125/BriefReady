import { useCallback, useRef, useState } from 'react';
import { analyzeRequirements } from '../services/api.js';
import {
  EXAMPLE_BAKERY_REQUEST,
  MAX_REQUEST_LENGTH,
  MIN_REQUEST_LENGTH,
} from '../utils/constants.js';

export function validateClientInput(text) {
  if (!text || !text.trim()) {
    return 'Please paste a client project request before analysing.';
  }
  const trimmedLen = text.trim().length;
  if (trimmedLen < MIN_REQUEST_LENGTH) {
    return `Request is too short (${trimmedLen} characters). Enter at least ${MIN_REQUEST_LENGTH} characters.`;
  }
  if (text.length > MAX_REQUEST_LENGTH) {
    return `Request exceeds the ${MAX_REQUEST_LENGTH.toLocaleString()} character limit (${text.length.toLocaleString()} characters).`;
  }
  return null;
}

export function useAnalysisSession() {
  const [requestInput, setRequestInput] = useState('');
  const [validationError, setValidationError] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const [analysis, setAnalysis] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [activeHighlight, setActiveHighlight] = useState(null);

  // Session-only edit state (always marked USER EDITED; never mutates original_request).
  const [briefEdits, setBriefEdits] = useState({});
  const [requirementEdits, setRequirementEdits] = useState({});
  const [questions, setQuestions] = useState([]);
  const [checklist, setChecklist] = useState([]);
  const [includeOriginalInExport, setIncludeOriginalInExport] = useState(true);
  const customQCounterRef = useRef(0);

  const updateInput = useCallback((value) => {
    setRequestInput(value);
    setValidationError(null);
    setApiError(null);
  }, []);

  const loadExample = useCallback(() => {
    setRequestInput(EXAMPLE_BAKERY_REQUEST);
    setValidationError(null);
    setApiError(null);
  }, []);

  const runAnalysis = useCallback(async (overrideText) => {
    const textToAnalyze = typeof overrideText === 'string' ? overrideText : requestInput;
    const clientErr = validateClientInput(textToAnalyze);
    if (clientErr) {
      setValidationError(clientErr);
      setApiError(null);
      return false;
    }

    setValidationError(null);
    setApiError(null);
    setIsLoading(true);

    try {
      const result = await analyzeRequirements(textToAnalyze);
      setAnalysis(result);
      setBriefEdits({});
      setRequirementEdits({});
      setQuestions((result.clarification_questions || []).map((q) => ({ ...q, isUserEdited: false })));
      setChecklist(
        (result.deliverables_checklist || []).map((d) => ({
          ...d,
          originalDescription: d.description,
          isUserEdited: false,
        }))
      );
      setActiveHighlight(null);
      setActiveTab('overview');
      return true;
    } catch (err) {
      // Preserve requestInput and do NOT replace or show partial results on failure.
      setApiError({
        message: err?.message || 'Requirement analysis failed. Please retry.',
        errorCode: err?.errorCode || 'UNKNOWN_ERROR',
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [requestInput]);

  const resetSession = useCallback(() => {
    setRequestInput('');
    setValidationError(null);
    setApiError(null);
    setAnalysis(null);
    setBriefEdits({});
    setRequirementEdits({});
    setQuestions([]);
    setChecklist([]);
    setActiveHighlight(null);
    setActiveTab('overview');
    customQCounterRef.current = 0;
  }, []);

  // Brief editing
  const updateBriefSection = useCallback((key, value) => {
    setBriefEdits((prev) => ({ ...prev, [key]: value }));
  }, []);

  const resetBriefSection = useCallback((key) => {
    setBriefEdits((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  // Individual requirement editing (preserves original quote untouched)
  const updateRequirementText = useCallback((id, updatedText, note) => {
    setRequirementEdits((prev) => ({
      ...prev,
      [id]: {
        requirement_text: updatedText,
        user_note: note ?? prev[id]?.user_note ?? '',
        isUserEdited: true,
      },
    }));
  }, []);

  const resetRequirementEdit = useCallback((id) => {
    setRequirementEdits((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  // Clarification questions editing
  const updateQuestion = useCallback((id, patch) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, ...patch, isUserEdited: true } : q))
    );
  }, []);

  const addCustomQuestion = useCallback(({ priority, question, whyItMatters, linkedTopic }) => {
    const labelMap = { P1: 'Essential', P2: 'Important', P3: 'Optional' };
    customQCounterRef.current += 1;
    const seq = customQCounterRef.current;
    setQuestions((prev) => [
      ...prev,
      {
        id: `Q-U-${String(seq).padStart(3, '0')}`,
        priority,
        priority_label: labelMap[priority] || 'Important',
        question: question.trim(),
        why_it_matters: whyItMatters.trim() || 'Added by reviewer during session review.',
        linked_finding_ids: [],
        linked_finding_type: 'missing',
        linked_topic: linkedTopic.trim() || 'Custom reviewer question',
        source_quote: null,
        isUserEdited: true,
        isUserAdded: true,
      },
    ]);
  }, []);

  const deleteCustomQuestion = useCallback((id) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  }, []);

  // Deliverables checklist editing
  const updateChecklistStatus = useCallback((id, status) => {
    setChecklist((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
  }, []);

  const updateChecklistDescription = useCallback((id, description) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              description,
              isUserEdited: description !== item.originalDescription,
            }
          : item
      )
    );
  }, []);

  const resetChecklistDescription = useCallback((id) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, description: item.originalDescription, isUserEdited: false }
          : item
      )
    );
  }, []);

  return {
    requestInput,
    validationError,
    apiError,
    isLoading,
    analysis,
    activeTab,
    setActiveTab,
    activeHighlight,
    setActiveHighlight,
    briefEdits,
    requirementEdits,
    questions,
    checklist,
    includeOriginalInExport,
    setIncludeOriginalInExport,
    updateInput,
    loadExample,
    runAnalysis,
    resetSession,
    updateBriefSection,
    resetBriefSection,
    updateRequirementText,
    resetRequirementEdit,
    updateQuestion,
    addCustomQuestion,
    deleteCustomQuestion,
    updateChecklistStatus,
    updateChecklistDescription,
    resetChecklistDescription,
  };
}
