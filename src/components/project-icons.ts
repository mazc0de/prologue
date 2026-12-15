import {
  BellIcon,
  BookOpenIcon,
  BotIcon,
  BriefcaseIcon,
  Building2Icon,
  CalendarIcon,
  CameraIcon,
  CarIcon,
  ChartColumnIcon,
  CloudIcon,
  CodeIcon,
  CpuIcon,
  CreditCardIcon,
  DatabaseIcon,
  GamepadIcon,
  GaugeIcon,
  GlobeIcon,
  GraduationCapIcon,
  HeartIcon,
  LayersIcon,
  MailIcon,
  MapPinIcon,
  MessageSquareIcon,
  MonitorIcon,
  MusicIcon,
  PackageIcon,
  PaletteIcon,
  PlaneIcon,
  PuzzleIcon,
  ReceiptIcon,
  ServerIcon,
  ShieldIcon,
  ShoppingCartIcon,
  SmartphoneIcon,
  StoreIcon,
  TerminalIcon,
  TicketIcon,
  TruckIcon,
  UtensilsIcon,
  VideoIcon,
  WalletIcon,
  WebhookIcon,
  ZapIcon,
  type LucideIcon,
} from 'lucide-react'

/**
 * The icons a Project can wear, by the name stored in `projects.icon`. None of them repeats a
 * DOMAIN_ICONS glyph, so a Project icon never reads as a Board, a Release or a Note.
 * Only add names: a removed one turns its Projects back to automatic.
 */
export const PROJECT_ICONS = {
  globe: GlobeIcon,
  smartphone: SmartphoneIcon,
  monitor: MonitorIcon,
  server: ServerIcon,
  database: DatabaseIcon,
  cloud: CloudIcon,
  terminal: TerminalIcon,
  code: CodeIcon,
  cpu: CpuIcon,
  bot: BotIcon,
  webhook: WebhookIcon,
  layers: LayersIcon,
  puzzle: PuzzleIcon,
  zap: ZapIcon,
  gauge: GaugeIcon,
  chart: ChartColumnIcon,
  shield: ShieldIcon,
  store: StoreIcon,
  cart: ShoppingCartIcon,
  'credit-card': CreditCardIcon,
  wallet: WalletIcon,
  receipt: ReceiptIcon,
  package: PackageIcon,
  truck: TruckIcon,
  'map-pin': MapPinIcon,
  car: CarIcon,
  plane: PlaneIcon,
  ticket: TicketIcon,
  message: MessageSquareIcon,
  mail: MailIcon,
  bell: BellIcon,
  calendar: CalendarIcon,
  camera: CameraIcon,
  video: VideoIcon,
  music: MusicIcon,
  gamepad: GamepadIcon,
  palette: PaletteIcon,
  book: BookOpenIcon,
  'graduation-cap': GraduationCapIcon,
  heart: HeartIcon,
  utensils: UtensilsIcon,
  building: Building2Icon,
  briefcase: BriefcaseIcon,
} satisfies Record<string, LucideIcon>

export type ProjectIconName = keyof typeof PROJECT_ICONS

export const PROJECT_ICON_NAMES = Object.keys(PROJECT_ICONS) as ProjectIconName[]

export function isProjectIconName(name: string | null | undefined): name is ProjectIconName {
  return name != null && Object.hasOwn(PROJECT_ICONS, name)
}

/** The automatic icon: picked from the Project id, so it stays the same on every screen and device. */
export function automaticProjectIcon(projectId: string): ProjectIconName {
  // FNV-1a: a cheap hash that spreads similar UUIDs over the whole list.
  let hash = 0x811c9dc5
  for (let i = 0; i < projectId.length; i++) {
    hash ^= projectId.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return PROJECT_ICON_NAMES[(hash >>> 0) % PROJECT_ICON_NAMES.length]
}

/** The icon a Project shows: its chosen one, or the automatic one when none is set or the name is unknown. */
export function projectIconName(project: { id: string; icon: string | null }): ProjectIconName {
  return isProjectIconName(project.icon) ? project.icon : automaticProjectIcon(project.id)
}
