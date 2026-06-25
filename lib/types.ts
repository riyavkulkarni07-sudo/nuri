export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type Group = {
  id: string;
  name: string;
  cover_gradient: string | null;
  sort_order: number;
};

export type Video = {
  id: string;
  group_id: string;
  title: string;
  youtube_video_id: string;
  source_channel: string;
  source_url: string | null;
  difficulty: Difficulty;
  topic: string | null;
  grammar_focus: string | null;
  sentence_count: number | null;
  coverage_note: string | null;
  sort_order: number;
  published: boolean;
};

export type BuiltFromPart = { ko: string; rom: string; meaning: string };

export type Chunk = {
  id: string;
  ko: string;
  rom: string;
  meaning: string;
  built_from: BuiltFromPart[];
  note?: string;
  pattern_id?: string;
};

export type Pattern = {
  id: string;
  formula: string;
  formula_rom: string;
  meaning: string;
  core_example: { ko: string; rom: string; en: string; explanation: string };
};

export type Example = {
  ko: string;
  rom: string;
  en: string;
  explanation: string;
  uses_pattern: boolean;
  vocab_from_sentence: string[];
};

export type QuizItem = {
  id: string;
  ko: string;
  rom: string;
  prompt: string;
  options: string[];
  answer_index: number;
  explanation: string;
};

export type Sentence = {
  id: string;
  ko: string;
  rom: string;
  en: string;
  explanation: string;
  timestamp_s: number | null;
  end_s: number | null;
  difficulty: Difficulty;
  chunks: Chunk[];
  patterns: Pattern[];
  examples: Example[];
  quiz: QuizItem[];
};

export type VideoSummary = {
  title: string;
  shown_when: string;
  items: Array<{
    text: string;
    tag?: string;
    example?: { ko: string; rom: string; en: string };
  }>;
};

export type LessonContent = {
  sentences: Sentence[];
  video_summary: VideoSummary;
};