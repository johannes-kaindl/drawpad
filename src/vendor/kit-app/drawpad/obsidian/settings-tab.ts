// vendored from obsidian-kit@0.164.3, src/apps/drawpad/obsidian/settings-tab.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Einstellungs-Tab von DrawPad (Spec § 5): deklarativ über `getSettingDefinitions` (Floor 1.15.1, kein `display()`), Hilfe-Zeile und Bereiche der Kit-Übersicht. Bereiche: Stift (die fünf Regler), Eingabe
 *  (Vorhersage, Coalesced, `desynchronized`), Skizze (Papier, Finger-Einstellung als Segment-Schalter, „Startwerte wiederherstellen“ mit Bestätigung), Messung („Druckproben aufzeichnen“, Standard aus).
 *  Die Finger-Einstellung gilt nur für dieses Gerät und steht NICHT in `data.json` (`sketch-device`). */
import { rawSettingItem } from "../../../kit-obsidian/setting-rows";
import { PluginSettingTab, type App, type Plugin, type Setting, type SettingDefinitionItem } from "obsidian";
import { getLang, t } from "../../../kit/i18n";
import type { FingerSetting } from "../../../kit/sketch-view";
import { confirmAction } from "../../../kit-obsidian/confirm";
import { buildSegmentedControl } from "../../../kit-obsidian/segmented-control";
import { installSettingsOverviewRefresh, settingsOverviewDefinitions, type SettingsArea } from "../../../kit-obsidian/settings-overview";
import { DEFAULT_SETTINGS, NUMBER_KEYS, NUMBER_LIMITS, type DrawPadSettings, type NumberKey } from "../core/settings";
import type { DrawpadApp } from "./app";

const BOOLEAN_KEYS = ["predicted", "coalesced", "desynchronized", "paper", "recordPressure"] as const;
type BooleanKey = (typeof BOOLEAN_KEYS)[number];

/** Anzeige eines Reglers: Ganzzahlen ohne, Bruchwerte mit einer oder zwei Stellen. */
const show = (key: NumberKey) => (v: number): string => (NUMBER_LIMITS[key].step >= 1 ? String(v) : String(Math.round(v * 100) / 100));

export class DrawPadSettingTab extends PluginSettingTab {
  constructor(app: App, plugin: Plugin, private readonly host: DrawpadApp) {
    super(app, plugin);
    installSettingsOverviewRefresh(this, () => this.areas());
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    const lang = getLang() === "de" ? "de" : "en";
    return settingsOverviewDefinitions({ help: { repo: "drawpad", lang }, areas: this.areas(), lang });
  }

  private slider(key: NumberKey, name: string, desc: string): SettingDefinitionItem {
    const l = NUMBER_LIMITS[key];
    return rawSettingItem({ name, desc, control: { type: "slider", key, min: l.min, max: l.max, step: l.step, displayFormat: show(key) } });
  }

  /** Zahlenfeld statt Schieber für Regler mit mehr als etwa 20 Stufen (UI-STANDARD §8). Nativ: ein Wert außerhalb der Grenzen wird nicht gespeichert, ein leeres Feld gibt `defaultValue` (gemessen 1.15.1, Kit `settings_walker`). */
  private numberField(key: NumberKey, name: string, desc: string): SettingDefinitionItem {
    const l = NUMBER_LIMITS[key];
    return rawSettingItem({ name, desc, control: { type: "number", key, min: l.min, max: l.max, step: l.step, defaultValue: DEFAULT_SETTINGS[key] } });
  }

  private toggle(key: BooleanKey, name: string, desc: string): SettingDefinitionItem {
    return rawSettingItem({ name, desc, control: { type: "toggle", key } });
  }

  /** Meldet der Stift dieses Geräts nur einen Druckwert, sagt die Beschreibung, dass die Linie gleich breit bleibt. */
  private pressureDesc(desc: string): string {
    const value = this.host.constantPressure;
    return value === null ? desc : `${desc} ${t("set.pressureConstant", new Intl.NumberFormat(getLang(), { maximumFractionDigits: 3 }).format(value))}`;
  }

  private areas(): SettingsArea[] {
    return [
      {
        kind: "fach", name: t("group.pen"), desc: t("area.penDesc"),
        displayValue: () => String(this.host.settings.strokeWidth),
        items: [
          this.slider("strokeWidth", t("set.strokeWidth"), t("set.strokeWidthDesc")),
          this.slider("smoothing", t("set.smoothing"), t("set.smoothingDesc")),
          this.slider("pressureInfluence", t("set.pressureInfluence"), this.pressureDesc(t("set.pressureInfluenceDesc"))),
          this.slider("pressureExponent", t("set.pressureExponent"), this.pressureDesc(t("set.pressureExponentDesc"))),
          this.numberField("minDistance", t("set.minDistance"), t("set.minDistanceDesc", String(NUMBER_LIMITS.minDistance.min), String(NUMBER_LIMITS.minDistance.max))),
        ],
      },
      {
        kind: "fach", name: t("group.input"), desc: t("area.inputDesc"),
        items: [
          this.toggle("predicted", t("set.predicted"), t("set.predictedDesc")),
          this.toggle("coalesced", t("set.coalesced"), t("set.coalescedDesc")),
          this.toggle("desynchronized", t("set.desynchronized"), t("set.desynchronizedDesc")),
        ],
      },
      {
        kind: "fach", name: t("group.sketch"), desc: t("area.sketchDesc"),
        items: [
          this.toggle("paper", t("set.paper"), t("set.paperDesc")),
          { name: t("set.finger"), desc: `${t("set.fingerDesc")} ${t("set.fingerAutoDesc")}`, render: (st: Setting) => { this.renderFinger(st); } },
          { name: t("set.reset"), desc: t("set.resetDesc"), render: (st: Setting) => { this.renderReset(st); } },
        ],
      },
      {
        kind: "storage",
        items: [rawSettingItem({ name: t("set.folder"), desc: t("set.folderDesc"), control: { type: "folder", key: "folder", placeholder: t("set.folderPlaceholder") } })],
      },
      {
        kind: "fach", name: t("group.measure"), desc: t("area.measureDesc"),
        displayValue: () => (this.host.settings.recordPressure ? "●" : "–"),
        items: [this.toggle("recordPressure", t("set.recordPressure"), t("set.recordPressureDesc", this.host.probeFileHint()))],
      },
    ];
  }

  private renderFinger(setting: Setting): void {
    setting.setName(t("set.finger")).setDesc(`${t("set.fingerDesc")} ${t("set.fingerAutoDesc")}`);
    buildSegmentedControl<FingerSetting>(setting.controlEl, {
      options: [
        { value: "auto", label: t("set.finger.auto") },
        { value: "always", label: t("set.finger.always") },
        { value: "never", label: t("set.finger.never") },
      ],
      value: this.host.finger,
      ariaLabel: t("set.finger"),
      onChange: (v) => { this.host.setFinger(v); },
    });
  }

  private renderReset(setting: Setting): void {
    setting.setName(t("set.reset")).setDesc(t("set.resetDesc"));
    setting.addButton((b) => b.setButtonText(t("set.resetButton")).onClick(() => { void this.confirmReset(); }));
  }

  private async confirmReset(): Promise<void> {
    const yes = await confirmAction(this.app, { title: t("set.resetTitle"), message: t("set.resetMessage"), confirmLabel: t("set.resetConfirm"), cancelLabel: t("set.resetCancel"), warning: true });
    if (!yes) return;
    await this.host.resetSettings();
    this.update();
  }

  // ── Wert-Vertrag der deklarativen API ──────────────────────────────────────────────────────────
  getControlValue(key: string): unknown {
    return (this.host.settings as unknown as Record<string, unknown>)[key];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    if (key !== "folder" && !(NUMBER_KEYS as string[]).includes(key) && !(BOOLEAN_KEYS as readonly string[]).includes(key)) return;
    await this.host.setSetting(key as keyof DrawPadSettings, value);
  }
}
