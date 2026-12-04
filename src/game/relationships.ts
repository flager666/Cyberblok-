import type { SpeakerId } from '../assets/portraits';
import { isJulkizacjaActive } from './rules';
import type {
  DialogueChoice,
  DialogueNode,
  DialogueToneVariant,
  PlayerStats,
  RelationshipNpcId,
  RelationshipStatus,
  RelationshipTier,
  StoryFlags,
} from './types';

const RELATIONSHIP_NPCS: ReadonlySet<string> = new Set<RelationshipNpcId>([
  'flager',
  'kondzio',
  'sasiad',
  'rysiek',
  'melci',
  'witek',
]);

const TIER_COLORS: Record<RelationshipTier, string> = {
  hostile: '#f87171',
  tense: '#fb923c',
  neutral: '#94a3b8',
  warm: '#38bdf8',
  trusted: '#34d399',
};

export function isRelationshipNpc(speaker: SpeakerId): speaker is RelationshipNpcId {
  return RELATIONSHIP_NPCS.has(speaker);
}

/**
 * Deterministically computes an NPC's relationship tier and tone label from existing
 * StoryFlags and PlayerStats (100% backwards-compatible with legacy save files).
 */
export function getNpcRelationship(
  npc: RelationshipNpcId,
  flags: StoryFlags,
  stats: PlayerStats
): RelationshipStatus {
  const julkizacja = isJulkizacjaActive(stats, flags);
  let score = 0;
  let tier: RelationshipTier = 'neutral';
  let label = 'NEUTRALNIE';

  switch (npc) {
    case 'flager': {
      if (flags.talkedBackAct1) score -= 1;
      if (flags.negotiatedHigherBlik) score += 1;
      if (flags.witek2025Defied) score += 1;
      if (flags.flagerSecretKnown) score += 1;
      if (flags.gpuOutcome === 'gifted_flager') score += 3;
      if (flags.sharedLastCig) score += 2;
      if (flags.pionizedFlager) score += 2;
      if (stats.autonomia >= 4) score += 1;
      if (julkizacja) score -= 2;

      if (score <= -2) {
        tier = 'hostile';
        label = 'WROGO';
      } else if (score === -1) {
        tier = 'tense';
        label = 'NAPIĘCIE';
      } else if (score <= 1) {
        tier = 'neutral';
        label = 'SZORSTKO';
      } else if (score <= 3) {
        tier = 'warm';
        label = 'RESPEKT';
      } else {
        tier = 'trusted';
        label = 'ZAUFANIE';
      }
      break;
    }

    case 'kondzio': {
      if (flags.kondzioExposed) score -= 3;
      if (flags.kondzioSniffed) score -= 2;
      if (flags.neighborState === 'awakened') score -= 1;
      if (flags.negotiated7030) score += 1;
      if (flags.paulinaRoute && !flags.kondzioExposed) score += 1;

      if (score <= -2) {
        tier = 'hostile';
        label = 'CHŁÓD';
      } else if (score === -1) {
        tier = 'tense';
        label = 'DYSTANS';
      } else if (score === 0) {
        tier = 'neutral';
        label = 'GŁADKO';
      } else if (score === 1) {
        tier = 'warm';
        label = 'UKŁAD';
      } else {
        tier = 'trusted';
        label = 'SOJUSZ';
      }
      break;
    }

    case 'sasiad': {
      if (flags.neighborState === 'awakened') score += 1;
      if (flags.neighborState === 'reprogrammed') score += 1;
      if (flags.neighborState === 'fled') score -= 3;
      if (flags.vendingState === 'hacked_free') score += 1;
      if (flags.vendingState === 'smashed') score -= 2;
      if (flags.redPixelOutcome === 'soldered_clean' || flags.redPixelOutcome === 'patched_dns') {
        score += 2;
      } else if (flags.redPixelOutcome === 'hijacked_ads') {
        score -= 2;
      } else if (flags.redPixelOutcome === 'taped_over') {
        score -= 1;
      }

      if (score <= -2) {
        tier = 'hostile';
        label = 'NIEUFNOŚĆ';
      } else if (score === -1) {
        tier = 'tense';
        label = 'DYSTANS';
      } else if (score === 0) {
        tier = 'neutral';
        label = flags.neighborState === 'meditating' ? 'TRANS' : 'NEUTRALNIE';
      } else if (score <= 2) {
        tier = 'warm';
        label = 'SWÓJ CHŁOP';
      } else {
        tier = 'trusted';
        label = 'ZAUFANIE';
      }
      break;
    }

    case 'rysiek': {
      if (flags.rysiekClosed) score -= 4;
      if (flags.gpuBluffFailed) score -= 2;
      if (flags.gpuDefectFound) score += 1;
      if (flags.potatoTradedForDdr4) score += 1;
      if (flags.gpuAcquired && !flags.gpuBoughtBlind) score += 1;
      if (flags.gpuServiced) score += 1;

      if (score <= -2) {
        tier = 'hostile';
        label = 'SPALONY';
      } else if (score === -1) {
        tier = 'tense';
        label = 'OSTROŻNIE';
      } else if (score === 0) {
        tier = 'neutral';
        label = 'BIZNES';
      } else if (score <= 2) {
        tier = 'warm';
        label = 'FACHOWIEC';
      } else {
        tier = 'trusted';
        label = 'SWÓJ Z BRANŻY';
      }
      break;
    }

    case 'melci': {
      if (flags.melciState === 'slapped') score -= 4;
      if (flags.melciState === 'dismissed') score -= 2;
      if (flags.melciWarned) score -= 1;
      if (julkizacja) score -= 1;
      if (flags.melciState === 'success') score += 3;
      if (flags.biologicalReset) score += 1;

      if (score <= -2) {
        tier = 'hostile';
        label = 'LÓD';
      } else if (score === -1) {
        tier = 'tense';
        label = 'DYSTANS';
      } else if (score === 0) {
        tier = 'neutral';
        label = 'BADAWCZO';
      } else if (score <= 2) {
        tier = 'warm';
        label = 'SYMPATIA';
      } else {
        tier = 'trusted';
        label = 'BLISKO';
      }
      break;
    }

    case 'witek': {
      score = -2;
      if (flags.witek2025Defied) score += 1;
      if (flags.droneInspected) score += 1;
      if (flags.logsInspected) score += 1;
      if (flags.fifiDriveFound) score += 1;

      if (score <= -2) {
        tier = 'hostile';
        label = 'POGARDA';
      } else if (score === -1) {
        tier = 'tense';
        label = 'GORYCZ';
      } else if (score === 0) {
        tier = 'neutral';
        label = 'OBSERWACJA';
      } else if (score === 1) {
        tier = 'warm';
        label = 'UZNANIE';
      } else {
        tier = 'trusted';
        label = 'RÓWNY';
      }
      break;
    }
  }

  return {
    npc,
    score,
    tier,
    label,
    colorHex: TIER_COLORS[tier],
  };
}

function matchesToneVariant(
  variant: DialogueToneVariant,
  nodeSpeaker: SpeakerId,
  flags: StoryFlags,
  stats: PlayerStats
): boolean {
  const targetNpc = variant.npc ?? (isRelationshipNpc(nodeSpeaker) ? nodeSpeaker : null);

  if (variant.tiers && variant.tiers.length > 0) {
    if (!targetNpc) return false;
    const rel = getNpcRelationship(targetNpc, flags, stats);
    if (!variant.tiers.includes(rel.tier)) return false;
  }

  if (variant.requireFlags) {
    for (const [k, expected] of Object.entries(variant.requireFlags)) {
      const actual = flags[k as keyof StoryFlags];
      if (actual !== expected) return false;
    }
  }

  if (variant.minAutonomia !== undefined && stats.autonomia < variant.minAutonomia) {
    return false;
  }

  if (variant.julkizacja !== undefined && isJulkizacjaActive(stats, flags) !== variant.julkizacja) {
    return false;
  }

  return true;
}

export interface ResolvedDialoguePresentation {
  text: string;
  stageNote?: string;
  relationship: RelationshipStatus | null;
}

export function resolveDialoguePresentation(
  node: DialogueNode,
  flags: StoryFlags,
  stats: PlayerStats
): ResolvedDialoguePresentation {
  const relationship = isRelationshipNpc(node.speaker)
    ? getNpcRelationship(node.speaker, flags, stats)
    : null;

  if (node.toneVariants && node.toneVariants.length > 0) {
    for (const variant of node.toneVariants) {
      if (matchesToneVariant(variant, node.speaker, flags, stats)) {
        return {
          text: variant.text,
          stageNote: variant.stageNote ?? node.stageNote,
          relationship,
        };
      }
    }
  }

  return {
    text: node.text,
    stageNote: node.stageNote,
    relationship,
  };
}

export function resolveChoiceLabel(
  choice: DialogueChoice,
  relationship: RelationshipStatus | null
): string {
  if (relationship && choice.toneLabels?.[relationship.tier]) {
    return choice.toneLabels[relationship.tier]!;
  }
  return choice.label;
}
