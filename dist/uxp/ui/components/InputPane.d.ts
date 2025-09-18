interface InputPaneProps {
    value: string;
    onChange: (value: string) => void;
    onParse: () => void;
    errors: string[];
}
export default function InputPane({ value, onChange, onParse, errors }: InputPaneProps): JSX.Element;
export {};
//# sourceMappingURL=InputPane.d.ts.map