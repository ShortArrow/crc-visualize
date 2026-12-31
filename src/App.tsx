import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { parseConfig, readFrames, type ConfigForm, type ConfigResult } from "./domain/parse";
import { crcRange, type CrcRange } from "./domain/hints";
import { fitPath, matching } from "./domain/narrow";
import { CATALOGUE, findPreset, TUTORIAL, type Preset } from "./domain/presets";
import { MessagesProvider, useMessages } from "./i18n/I18n";
import { pickLocale, type Locale } from "./i18n/locale";
import { MESSAGES } from "./i18n/messages";
import { bitsFromBytes, trace, type Bit, type CrcParams, type ParamName } from "./domain/trace";
import { breakIndices, toggleBit, toggleByte, toggleLine, type Breakpoint } from "./playback/breakpoints";
import { animationMs, stepDurations, type SpeedMode } from "./playback/playback";
import { usePlayer } from "./playback/usePlayer";
import { BreakpointList } from "./ui/BreakpointList";
import type { CodeLang } from "./ui/code";
import { CodeLangSelect, CodeView } from "./ui/CodeView";
import { keyOf, valueHex } from "./ui/format";
import { crcOf } from "./domain/equivalence";
import { ConfigPanel, formFromParams, formFromPreset } from "./ui/ConfigPanel";
import { Controls } from "./ui/Controls";
import { Docked } from "./ui/Dock";
import { followElements } from "./ui/follow";
import { DiagramZoomButtons, useDiagramZoom } from "./ui/DiagramZoom";
import { useFittedPanelRatio } from "./ui/fitPanel";
import { LfsrView } from "./ui/LfsrView";
import { logEntries } from "./ui/log";
import { NamesPage, NamesToc } from "./ui/NamesPage";
import { CyclicPage } from "./ui/CyclicPage";
import { RedundancyPage } from "./ui/RedundancyPage";
import { EquivalencePage } from "./ui/EquivalencePage";
import { CheckPage } from "./ui/CheckPage";
import { EstimatePage, EstimateSidebar } from "./ui/EstimatePage";
import { TablePage } from "./ui/TablePage";
import { CurrentSettingsSidebar } from "./ui/CurrentSettingsSidebar";
import { GeneratorSidebar, generatorStatus } from "./ui/GeneratorSidebar";
import { NarrowPage, NarrowSidebar } from "./ui/NarrowPage";
import { FieldTip } from "./ui/FieldTip";
import { useFieldTip } from "./ui/useFieldTip";
import type { ParamFocus } from "./ui/paramFocus";
import type { FieldName } from "./ui/paramInfo";
import { parseRoute, type Route } from "./ui/route";
import { Splitter } from "./ui/Splitter";
import { CompareSection, EMPTY_COMPARE, readLog, type CompareForm } from "./ui/CompareSection";
import { diffByte } from "./domain/compare";
import { EMPTY_PAGE_COMPARE, type PageCompare } from "./ui/pageCompare";
import { SidebarSections } from "./ui/SidebarSections";
import { FramePanel } from "./ui/FramePanel";
import { StepLog } from "./ui/StepLog";
import { VariablesView } from "./ui/VariablesView";
import { Workbench } from "./ui/Workbench";
import { DEFAULT_PANES, fitLayout, loadLayout, saveLayout, splitShare, type PaneLayout } from "./ui/panes";
import { useScreen } from "./ui/phone";
import { PanelTabs, tabPanel, type PanelTab } from "./ui/PanelTabs";
import { screenZoom, viewWidth } from "./ui/zoom";
import { initialSettings, persistSettings, type Settings } from "./settings";

const CHECK_BITS = bitsFromBytes([...new TextEncoder().encode("123456789")]);
const DEFAULT_SETTINGS: Settings = {
  form: formFromPreset(TUTORIAL),
  speedMode: "auto",
  rate: 1,
  loop: false,
  codeLang: "pseudo",
  locale: pickLocale(navigator.languages),
  breakpoints: [],
};
const sameBits = (a: readonly Bit[], b: readonly Bit[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Takes the editor area and status bar contents and fits them into the screen frame. */
type Frame = (editor: ReactNode, status: ReactNode) => ReactNode;

export function App() {
  const [restored] = useState(() => initialSettings(DEFAULT_SETTINGS));
  const [locale, setLocale] = useState<Locale>(restored.locale);
  return (
    <MessagesProvider value={MESSAGES[locale]}>
      <Screen restored={restored} locale={locale} onLocale={setLocale} />
    </MessagesProvider>
  );
}

type ScreenProps = Readonly<{ restored: Settings; locale: Locale; onLocale: (locale: Locale) => void }>;

/** Assembles the page and screen frame within the display language. */
function Screen({ restored, locale, onLocale }: ScreenProps) {
  const [form, setForm] = useState<ConfigForm>(restored.form);
  const [speedMode, setSpeedMode] = useState<SpeedMode>(restored.speedMode);
  const [rate, setRate] = useState(restored.rate);
  const [loop, setLoop] = useState(restored.loop);
  const [codeLang, setCodeLang] = useState<CodeLang>(restored.codeLang);
  const [breakpoints, setBreakpoints] = useState<readonly Breakpoint[]>(restored.breakpoints);
  const [compare, setCompare] = useState<CompareForm>(EMPTY_COMPARE);
  const [pageCompare, setPageCompare] = useState<PageCompare>(EMPTY_PAGE_COMPARE);
  const [estimateCount, setEstimateCount] = useState<number | undefined>(undefined);
  const current = [form, speedMode, rate, loop, codeLang, locale, breakpoints];
  const atOpening = useRef(current);
  const changed = useRef(false);
  useEffect(() => {
    changed.current ||= current.some((value, i) => !Object.is(value, atOpening.current[i]));
    persistSettings({ form, speedMode, rate, loop, codeLang, locale, breakpoints }, changed.current);
  }, [form, speedMode, rate, loop, codeLang, locale, breakpoints]);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const m = useMessages();
  const [layout, setLayout] = useLayout();
  const [focused, setFocused] = useState<ParamName | undefined>(undefined);
  const focus: ParamFocus = { focused, onFocus: setFocused };
  const [hoveredField, setHoveredField] = useState<FieldName | undefined>(undefined);
  const tip = useFieldTip();
  const config = useMemo(() => parseConfig(form), [form]);
  const shown = useLastValid(config);
  const preset = config.ok ? findPreset(config.params) : undefined;
  const route = useRoute();
  const openInVisualizer = (next: ConfigForm) => {
    setForm(next);
    location.hash = "";
  };

  const settingsBody = (
    <>
      <ConfigPanel
        form={form}
        params={config.ok ? config.params : undefined}
        presetName={preset?.name}
        errors={config.ok ? {} : config.errors}
        onChange={setForm}
        focus={focus}
        onFieldHover={setHoveredField}
        tip={tip}
      />
      {config.ok ? <p className="config-crc">crc = {valueHex(crcOf(config.params, config.bits), config.params.width)}</p> : null}
      <FramePanel
        form={form}
        params={config.ok ? config.params : undefined}
        rangeError={config.ok ? undefined : config.errors.range}
        onChange={setForm}
        onFieldHover={setHoveredField}
        tip={tip}
      />
      <FieldTip
        target={tip.target}
        params={config.ok ? config.params : undefined}
        onEnter={tip.keep}
        onLeave={tip.leave}
        onClose={tip.close}
      />
    </>
  );
  const frame =
    (sidebar: ReactNode): Frame =>
    (editor, status) => (
      <Workbench
        route={route}
        layout={layout}
        onLayout={setLayout}
        locale={locale}
        onLocale={onLocale}
        sidebar={sidebar}
        editor={editor}
        status={status}
      />
    );

  if (route.page === "names") {
    return frame(<NamesToc />)(
      <NamesPage target={route.param} compare={pageCompare} onCompare={setPageCompare} />,
      <span>{m.pages.names}</span>,
    );
  }
  if (route.page === "narrow") {
    const path = fitPath(CATALOGUE, route.path);
    const open = (p: Preset) => openInVisualizer(formFromPreset(p));
    const props = { presets: CATALOGUE, path, onOpen: open };
    return frame(<NarrowSidebar {...props} />)(
      <NarrowPage {...props} compare={pageCompare} onCompare={setPageCompare} />,
      <span>{m.narrow.status(matching(CATALOGUE, path.fixed).length)}</span>,
    );
  }
  if (route.page === "cyclic" || route.page === "redundancy") {
    const { page, generator } = route;
    const key = `${generator.width}/${generator.poly}`;
    const open = ({ params, input }: Pick<Preset, "params" | "input">) => openInVisualizer(formFromParams(params, input));
    return frame(<GeneratorSidebar page={page} generator={generator} />)(
      page === "cyclic" ? (
        <CyclicPage key={key} generator={generator} onOpen={open} />
      ) : (
        <RedundancyPage key={key} generator={generator} />
      ),
      <span>{generatorStatus(generator)}</span>,
    );
  }
  if (route.page === "estimate") {
    const open = (params: CrcParams, input: Preset["input"]) => openInVisualizer(formFromParams(params, input));
    return frame(<EstimateSidebar />)(
      <EstimatePage onOpen={open} onCount={setEstimateCount} />,
      <span>{estimateCount === undefined ? m.pages.estimate : m.estimate.status(estimateCount)}</span>,
    );
  }
  if (route.page === "equivalence" || route.page === "check" || route.page === "table") {
    return frame(<CurrentSettingsSidebar config={config} form={form} />)(
      {
        check: <CheckPage key={keyOf(config)} config={config} preset={preset} compare={pageCompare} onCompare={setPageCompare} />,
        table: (
          <TablePage
            key={keyOf(config)}
            config={config}
            playback={{ speedMode, rate, loop, onSpeedMode: setSpeedMode, onRate: setRate, onLoop: setLoop }}
            compare={pageCompare}
            onCompare={setPageCompare}
          />
        ),
        equivalence: <EquivalencePage config={config} compare={pageCompare} onCompare={setPageCompare} />,
      }[route.page],
      <span>{config.ok ? (preset?.name ?? "custom") : m.settings.invalidStatus}</span>,
    );
  }
  return (
    <Visualizer
      params={shown.params}
      bits={shown.bits}
      invalid={!config.ok}
      presetName={preset?.name ?? "custom"}
      check={preset && sameBits(shown.bits, CHECK_BITS) ? preset.check : undefined}
      speedMode={speedMode}
      rate={rate}
      loop={loop}
      codeLang={codeLang}
      focus={focus}
      inputHovered={hoveredField === "input"}
      layout={layout}
      settings={settingsBody}
      breakpoints={breakpoints}
      onBreakpoints={setBreakpoints}
      compare={compare}
      onCompare={setCompare}
      range={crcRange(shown.bits, form.inputMode === "hex" ? readFrames(form) : undefined, shown.params.width)}
      frame={frame}
      onSpeedMode={setSpeedMode}
      onRate={setRate}
      onLoop={setLoop}
      onCodeLang={setCodeLang}
      onLayout={setLayout}
    />
  );
}

/**
 * The parameters and bits of config, or while config is invalid, those of the last valid config (CRC-3/TUTORIAL with no input
 * before there was one). The visualizer keeps them so it stays mounted, and the field being typed in keeps its focus.
 */
function useLastValid(config: ConfigResult): Readonly<{ params: CrcParams; bits: Bit[] }> {
  const last = useRef(config.ok ? config : { params: TUTORIAL.params, bits: [] as Bit[] });
  if (config.ok) last.current = config;
  return last.current;
}

/** Screen layout; restored from localStorage and fitted to the current screen, saved on each change unless save is false. */
function useLayout(): [PaneLayout, (layout: PaneLayout, save?: boolean) => void] {
  const [layout, setLayout] = useState(() => fitLayout(loadLayout(), viewWidth()));
  const update = (next: PaneLayout, save = true) => {
    setLayout(next);
    if (save) saveLayout(next);
  };
  return [layout, update];
}

/** The page the URL fragment points to; re-read whenever the fragment changes. */
function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const onHash = () => setRoute(parseRoute(location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return route;
}

type VisualizerProps = Readonly<{
  params: CrcParams;
  bits: Bit[];
  /** The settings are invalid: params and bits are the last valid ones, and only the settings are shown. */
  invalid: boolean;
  presetName: string;
  check: bigint | undefined;
  speedMode: SpeedMode;
  rate: number;
  loop: boolean;
  codeLang: CodeLang;
  focus: ParamFocus;
  /** Whether the input field is under the mouse or focus, which highlights the input stream. */
  inputHovered: boolean;
  layout: PaneLayout;
  /** The settings panel and the tooltips, shown in the Settings section of the sidebar. */
  settings: ReactNode;
  breakpoints: readonly Breakpoint[];
  /** What is pasted into the Compare section; it stays when the settings change. */
  compare: CompareForm;
  onCompare: (compare: CompareForm) => void;
  /** The CRC range among the bytes around it, for the range hint of the Compare section. */
  range: CrcRange | undefined;
  onBreakpoints: (breakpoints: readonly Breakpoint[]) => void;
  /** Fits the editor area and status bar into the screen frame with the given sidebar. */
  frame: (sidebar: ReactNode) => Frame;
  onSpeedMode: (mode: SpeedMode) => void;
  onRate: (rate: number) => void;
  onLoop: (loop: boolean) => void;
  onCodeLang: (lang: CodeLang) => void;
  onLayout: (layout: PaneLayout, save?: boolean) => void;
}>;

/** Parts of the diagram values flow through at the step shown. */
const FLOWING_PARTS = ".reg.hit, .gate.active, .fb-box.arriving";

/**
 * Step sequence and playback state for one configuration; when the configuration changes, playback goes back to the first step and
 * stops. While the settings are invalid, the sidebar has only the settings and the editor area says so.
 * On a phone it has no splitters: the controls are docked, the diagram stays on top at a readable size, and the code and the log
 * scroll below it. On any screen, a diagram larger than its area scrolls, and at each step it is scrolled to bring the most
 * significant register and the head of the flow (FLOWING_PARTS) into view.
 */
function Visualizer(props: VisualizerProps) {
  const {
    params,
    bits,
    invalid,
    presetName,
    check,
    speedMode,
    rate,
    loop,
    codeLang,
    focus,
    inputHovered,
    layout,
    settings,
    breakpoints,
    compare,
    range,
    frame,
  } = props;
  const { onSpeedMode, onRate, onLoop, onCodeLang, onLayout, onBreakpoints, onCompare } = props;
  const m = useMessages();
  const { tier, keepsSidebar } = useScreen();
  const [phone, short] = [tier === "phone", tier === "short"];
  const variablesBesideCode = short || (!phone && !keepsSidebar);
  const [tab, setTab] = useState<PanelTab>("software");
  const [tabAside, setTabAside] = useState<HTMLDivElement | null>(null);
  const split = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const hardware = useRef<HTMLElement>(null);
  /**
   * The lengths the two boundaries share out, in the app's own CSS px: the bottom panel's height of the split's (less its boundary),
   * and the pseudocode's width of the panel's (less its boundary).
   */
  const splitSizes = () => {
    const z = screenZoom();
    const size = (el: Element | null | undefined, axis: "width" | "height") => (el?.getBoundingClientRect()[axis] ?? 0) / z;
    const [s, p] = [split.current, panel.current];
    return {
      panel: size(p, "height"),
      split: Math.max(1, size(s, "height") - size(s?.querySelector('[data-splitter="panel"]'), "height")),
      code: size(p?.querySelector(".software"), "width"),
      panelWidth: Math.max(1, size(p, "width") - size(p?.querySelector('[data-splitter="code"]'), "width")),
    };
  };
  const dragFrom = useRef(splitSizes());
  const withPanel = (panelRatio: number) => fitLayout({ ...layout, panelRatio }, viewWidth());
  const withCode = (codeRatio: number) => fitLayout({ ...layout, codeRatio }, viewWidth());
  const run = keyOf([params, bits]);
  const zoom = useDiagramZoom(run, hardware);
  const panelRatio = useFittedPanelRatio(split, hardware, layout.panelRatio, !phone && zoom.scale === undefined, [run]);
  const steps = useMemo(() => trace(params, bits), [run]);
  const log = readLog(params, steps, compare);
  const markedByte = bits.length % 8 === 0 && log?.ok ? diffByte(log.value) : undefined;
  useEffect(() => {
    if (markedByte !== undefined) setTab("log");
  }, [markedByte]);
  const durations = useMemo(() => stepDurations(steps, speedMode), [steps, speedMode]);
  const breaks = useMemo(() => breakIndices(steps, breakpoints), [steps, breakpoints]);
  const { player, send, stepMs } = usePlayer({ run, durations, rate, loop, onLoop, breaks });
  const lineBreaks = new Map(breakpoints.flatMap((b) => (b.kind === "line" ? [[b.runs, b.enabled] as const] : [])));
  const byteBreaks = new Map(breakpoints.flatMap((b) => (b.kind === "byte" ? [[b.byte, b.enabled] as const] : [])));
  const bitBreaks = new Map(breakpoints.flatMap((b) => (b.kind === "bit" ? [[b.bit, b.enabled] as const] : [])));
  const step = steps[player.index]!;
  const animMs = animationMs(stepMs);

  useEffect(() => {
    if (hardware.current) followElements(hardware.current, `.reg[data-bit="${params.width - 1}"]`, FLOWING_PARTS);
  }, [phone, player.index, zoom.scale]);

  const [latest] = logEntries(steps, player.index, 1, m);
  const variables = <VariablesView steps={steps} index={player.index} />;
  const variablesPane = (
    <div className="variables-pane">
      <h2>{m.debug.variables}</h2>
      {variables}
    </div>
  );
  const sidebar = (
    <SidebarSections
      sections={[
        { id: "settings", title: m.settings.heading, body: settings },
        ...(invalid
          ? []
          : [
              {
                id: "compare",
                title: m.compare.heading,
                body: (
                  <CompareSection
                    params={params}
                    steps={steps}
                    bits={bits}
                    range={range}
                    form={compare}
                    onChange={onCompare}
                    onSeek={(index) => send({ type: "seek", index })}
                  />
                ),
              },
            ]),
        ...(phone || variablesBesideCode || invalid ? [] : [{ id: "variables", title: m.debug.variables, body: variables }]),
        ...(invalid
          ? []
          : [
              {
                id: "breakpoints",
                title: m.debug.breakpoints,
                body: (
                  <BreakpointList
                    breakpoints={breakpoints}
                    params={params}
                    steps={steps}
                    index={player.index}
                    lang={codeLang}
                    onChange={onBreakpoints}
                  />
                ),
              },
            ]),
      ]}
    />
  );
  if (invalid) {
    return frame(sidebar)(<p className="invalid-config">{m.settings.invalid}</p>, <span>{m.settings.invalidStatus}</span>);
  }

  return frame(sidebar)(
    <div className="visualizer" style={{ "--anim-ms": `${animMs}ms` } as CSSProperties}>
      <Docked>
        <Controls
          player={player}
          length={steps.length}
          speedMode={speedMode}
          rate={rate}
          loop={loop}
          send={send}
          onSpeedMode={onSpeedMode}
          onRate={onRate}
          onLoop={onLoop}
        />
      </Docked>
      <div
        className="viz-split"
        ref={split}
        style={phone ? undefined : { gridTemplateRows: `minmax(0, ${1 - panelRatio}fr) auto minmax(0, ${panelRatio}fr)` }}
      >
        <section className={`hardware ${zoom.scale === undefined ? "" : "zoomed"}`} ref={hardware}>
          <div className="hardware-head">
            <h2>
              {m.visualizer.hardware}
              <span className="legend">
                {m.visualizer.legend.xor}
                <span className="swatch hot">{m.visualizer.legend.one}</span>
                <span className="swatch zero">{m.visualizer.legend.zero}</span>
                <span className="swatch warn">{m.visualizer.legend.busy}</span>
                <span className="swatch ok">{m.visualizer.legend.crc}</span>
                <span className="swatch param">{m.visualizer.legend.param}</span>
              </span>
            </h2>
            <DiagramZoomButtons zoom={zoom} />
          </div>
          <LfsrView
            params={params}
            step={step}
            next={steps[player.index + 1]}
            stepIndex={player.index}
            animMs={animMs}
            focused={focus.focused ?? (inputHovered ? "input" : undefined)}
            byteBreaks={byteBreaks}
            onToggleByte={(k) => onBreakpoints(toggleByte(breakpoints, k))}
            bitBreaks={bitBreaks}
            onToggleBit={(n) => onBreakpoints(toggleBit(breakpoints, n))}
            scale={zoom.scale}
          />
        </section>
        {phone ? null : (
          <Splitter
            axis="y"
            name="panel"
            label={m.workbench.splitters.panel}
            onStart={() => (dragFrom.current = splitSizes())}
            onMove={(dy) => onLayout(withPanel(splitShare(dragFrom.current.panel - dy, dragFrom.current.split)), false)}
            onStep={(dy) => onLayout(withPanel(splitShare(splitSizes().panel - dy, splitSizes().split)))}
            onReset={() => onLayout(withPanel(DEFAULT_PANES.panelRatio))}
            onEnd={() => onLayout(layout)}
          />
        )}
        <section
          className="panel"
          ref={panel}
          style={
            short
              ? undefined
              : { gridTemplateColumns: `minmax(0, ${layout.codeRatio}fr) auto minmax(0, ${1 - layout.codeRatio}fr)` }
          }
        >
          {short ? <PanelTabs value={tab} onChange={setTab} aside={setTabAside} /> : null}
          <div className="software" {...tabPanel(short, "software", tab)}>
            <h2>
              {short ? null : m.visualizer.software}
              <CodeLangSelect value={codeLang} onChange={onCodeLang} />
            </h2>
            <div className="software-body">
              <CodeView
                params={params}
                step={step}
                focus={focus}
                lang={codeLang}
                lineBreaks={lineBreaks}
                onToggleLine={(runs) => onBreakpoints(toggleLine(breakpoints, runs))}
                lineAtTop={short}
              />
              {variablesBesideCode ? variablesPane : null}
            </div>
          </div>
          {phone ? variablesPane : null}
          {phone || short ? null : (
            <Splitter
              axis="x"
              name="code"
              label={m.workbench.splitters.code}
              onStart={() => (dragFrom.current = splitSizes())}
              onMove={(dx) => onLayout(withCode(splitShare(dragFrom.current.code + dx, dragFrom.current.panelWidth)), false)}
              onStep={(dx) => onLayout(withCode(splitShare(splitSizes().code + dx, splitSizes().panelWidth)))}
              onReset={() => onLayout(withCode(DEFAULT_PANES.codeRatio))}
              onEnd={() => onLayout(layout)}
            />
          )}
          <div className="log-pane" {...tabPanel(short, "log", tab)}>
            <StepLog
              params={params}
              steps={steps}
              onSeek={(index) => send({ type: "seek", index })}
              current={player.index}
              input={bits}
              check={check}
              diffByte={markedByte}
              {...(short ? { viewsIn: tab === "log" ? tabAside : null } : {})}
              {...(short ? {} : { title: m.visualizer.log })}
            />
          </div>
        </section>
      </div>
    </div>,
    <>
      <span className="status-preset">{presetName}</span>
      <span className="status-step">{latest!.title}</span>
      <span className="status-crc">
        crc = {latest!.bin} {latest!.hex}
      </span>
    </>,
  );
}
