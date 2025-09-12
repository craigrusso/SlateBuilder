export type Fps = 23.976 | 24 | 25 | 29.97 | 30 | 50 | 59.94 | 60;

export interface ParsedInput {
  project: string;
  evs: string;
  music: string;
  titles: string[];
}

export interface SlateSpec {
  index: number;
  title: string;
  inFrames: number;
  outFrames: number;
  blackInFrames: number;
  blackOutFrames: number;
  nextMinuteMarkerFrames: number;
  timecode: string;
}

export interface Typography {
  fontFamily: string;
  projectSize: number;
  evsSize: number;
  musicSize: number;
  titleSize: number;
  lineSpacing: number;
  textColor: string;
  backgroundColor: string;
  projectWeight: 'Regular' | 'Semibold' | 'Bold';
  evsWeight: 'Regular' | 'Semibold' | 'Bold';
  musicWeight: 'Regular' | 'Semibold' | 'Bold';
  titleWeight: 'Regular' | 'Semibold' | 'Bold';
}

export interface SequenceOptions {
  fps: Fps;
  dropFrame: boolean;
  width: number;
  height: number;
  timecodeStart: string;
}

export interface SlateOptions {
  slateDuration: number;
  blackDuration: number;
  typography: Typography;
  showTrt: boolean;
  includeSlatesTort: boolean;
}

export interface BuildResult {
  success: boolean;
  error?: string;
  slatesCreated: number;
  totalDuration: string;
}