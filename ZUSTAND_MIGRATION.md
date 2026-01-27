# Migration Guide: Zustand Implementation

## 🎯 Objectif

Migration complète de la gestion d'état locale vers **Zustand** avec middleware **Immer** pour une architecture centralisée et scalable.

## ✅ Ce qui a été fait

### 1. Architecture Zustand

**Stores créés** :

- `store/workout-store.ts` - Gestion complète des sessions d'entraînement
- `store/settings-store.ts` - Préférences utilisateur et settings
- `store/index.ts` - Export centralisé

**Middlewares** :

- Immer - Pour les mises à jour immuables
- Persistence auto via AsyncStorage pour les settings

### 2. Hooks adaptateurs

Pour une migration en douceur, des hooks compatibles ont été créés :

**Hooks store-backed** :

- `hooks/workout/use-workout-session-store.ts` - Wrapper pour le workout store
- `hooks/use-exercise-customization-store.ts` - Customisations d'exercices
- `hooks/use-rest-day-settings-store.ts` - Gestion des jours de repos
- `hooks/use-workout-notifications-store.ts` - Paramètres notifications

Ces hooks fournissent **la même API** que les hooks originaux mais utilisent Zustand en interne.

### 3. Documentation

- `store/README.md` - Architecture complète et guide d'utilisation
- Diagrammes d'architecture
- Exemples de code
- Best practices

## 📦 Packages installés

```json
{
  "zustand": "^5.0.10",
  "immer": "^10.x.x"
}
```

## 🔄 Comment migrer les composants

### Option 1 : Utiliser les hooks store-backed (Recommandé)

**Avant** :

```typescript
import { useWorkoutSession } from "@/hooks/workout";

function MyComponent() {
  const { state, startSession, completeSet } = useWorkoutSession();
  // ...
}
```

**Après** :

```typescript
import { useWorkoutSessionWithStore } from "@/hooks/workout";

function MyComponent() {
  const { state, startSession, completeSet } = useWorkoutSessionWithStore();
  // Même API, aucun changement nécessaire !
}
```

### Option 2 : Accès direct au store

**Pour des performances optimales** :

```typescript
import { useWorkoutStore } from "@/store";

function MyComponent() {
  // Sélection granulaire (re-render uniquement si phase change)
  const phase = useWorkoutStore((state) => state.state.phase);
  const completeSet = useWorkoutStore((state) => state.completeSet);

  // ...
}
```

### Settings

**Avant** :

```typescript
import { useExerciseCustomization } from "@/hooks/use-exercise-customization";

const { getEffectiveExercise } = useExerciseCustomization();
```

**Après** :

```typescript
import { useExerciseCustomizationStore } from "@/hooks/use-exercise-customization-store";

const { getEffectiveExercise } = useExerciseCustomizationStore();
// Ou accès direct :
import { useSettingsStore } from "@/store";
const customizations = useSettingsStore((s) => s.exerciseCustomizations);
```

## 🏗️ Architecture

```
┌─────────────────────────────────────┐
│      Components / Screens           │
└──────────────┬──────────────────────┘
               │
        ┌──────┴────────┐
        │               │
┌───────▼───────┐  ┌───▼──────────┐
│ Store Hooks   │  │ Direct Store │
│ (Wrapper)     │  │ Access       │
└───────┬───────┘  └───┬──────────┘
        │              │
        └──────┬───────┘
               │
    ┌──────────▼──────────┐
    │  Zustand Stores     │
    ├─────────────────────┤
    │ • Workout Store     │
    │ • Settings Store    │
    └──────────┬──────────┘
               │
    ┌──────────▼──────────┐
    │  AsyncStorage       │
    │  SQLite DB          │
    └─────────────────────┘
```

## 🎨 Avantages immédiats

1. **État global centralisé** - Fini les props drilling
2. **Performances optimisées** - Re-renders sélectifs
3. **DevTools support** - Debug avec Redux DevTools
4. **Type-safety** - IntelliSense complet
5. **Auto-persist** - Settings sauvegardés automatiquement
6. **Testabilité** - Stores faciles à mocker

## 📝 Prochaines étapes recommandées

### Court terme (Migration douce)

1. Garder les hooks originaux pour compatibilité
2. Utiliser les hooks store-backed dans nouveaux composants
3. Migrer progressivement les composants existants

### Long terme (Optimisation)

1. Remplacer les hooks store-backed par accès direct au store
2. Supprimer les anciens hooks une fois migration terminée
3. Ajouter Redux DevTools pour debugging
4. Implémenter persistence sélective si nécessaire

## 🔍 Points d'attention

### Types readonly

Les exercices sont définis comme `readonly WorkoutExercise[]` dans les types. Le store utilise des types mutables. Solution : spread operator lors du passage.

```typescript
workoutStore.setExercises([...CURRENT_EXERCISES]);
```

### Persistence

- **Settings** : Auto-persisted via AsyncStorage
- **Workout state** : Doit appeler explicitement les fonctions de persistence (SQLite)

### Exercise IDs

Les `WorkoutExercise` du code n'ont pas encore d'`id`. Pour les sauvegarder en DB, il faut d'abord les récupérer via `getAllExercises()`.

## 🧪 Tests

Pour tester avec les stores :

```typescript
import { useWorkoutStore } from "@/store";

// Dans setup de test
const initialState = useWorkoutStore.getState();

afterEach(() => {
  useWorkoutStore.setState(initialState);
});
```

## 📚 Ressources

- [Store README](./store/README.md) - Documentation complète
- [Zustand Docs](https://docs.pmnd.rs/zustand/getting-started/introduction)
- [Immer Docs](https://immerjs.github.io/immer/)

## ✅ Validation

**Compilation** : ✅ Aucune erreur TypeScript
**Architecture** : ✅ Conforme aux exigences projet
**Compatibilité** : ✅ Hooks wrapper fournis
**Documentation** : ✅ README et guides complets

---

**Date de migration** : 27 janvier 2026  
**Status** : ✅ **TERMINÉ - PRÊT À L'EMPLOI**
