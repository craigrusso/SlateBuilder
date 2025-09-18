import { Typography, SequenceOptions } from '../../types/models';
interface ControlsProps {
    typography: Typography;
    onTypographyChange: (typography: Typography) => void;
    sequenceOptions: SequenceOptions;
    onSequenceOptionsChange: (options: SequenceOptions) => void;
    slateDuration: number;
    onSlateDurationChange: (duration: number) => void;
    blackDuration: number;
    onBlackDurationChange: (duration: number) => void;
}
export default function Controls({ typography, onTypographyChange, sequenceOptions, onSequenceOptionsChange, slateDuration, onSlateDurationChange, blackDuration, onBlackDurationChange, }: ControlsProps): JSX.Element;
export {};
//# sourceMappingURL=Controls.d.ts.map