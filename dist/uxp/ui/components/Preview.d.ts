import { ParsedInput, SlateSpec, Typography } from '../../types/models';
interface PreviewProps {
    parsedInput: ParsedInput | null;
    slateSpecs: SlateSpec[];
    layoutErrors: string[];
    typography: Typography;
}
export default function Preview({ parsedInput, slateSpecs, layoutErrors, typography, }: PreviewProps): JSX.Element;
export {};
//# sourceMappingURL=Preview.d.ts.map