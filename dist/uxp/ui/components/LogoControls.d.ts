import { LogoAsset, LogoSettings } from '../../types/models';
interface LogoControlsProps {
    logos: LogoAsset[];
    selectedLogoId: string | null;
    onSelectLogo: (id: string | null) => void;
    onImportLogo: () => void;
    settings: LogoSettings;
    onSettingsChange: (updates: Partial<LogoSettings>) => void;
}
export default function LogoControls({ logos, selectedLogoId, onSelectLogo, onImportLogo, settings, onSettingsChange, }: LogoControlsProps): JSX.Element;
export {};
//# sourceMappingURL=LogoControls.d.ts.map