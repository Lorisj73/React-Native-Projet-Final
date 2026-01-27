# Détection Automatique de Répétitions - Mode EMOM

## Vue d'ensemble

Le mode EMOM (Every Minute On the Minute) dispose d'une fonctionnalité de détection automatique de répétitions utilisant l'accéléromètre du téléphone. Cette fonctionnalité permet de compter automatiquement les répétitions en détectant les mouvements du téléphone pendant l'exercice.

## Fonctionnement

### Principe de détection

Le système utilise l'accéléromètre pour mesurer l'accélération totale du téléphone dans les 3 axes (x, y, z). Lorsqu'un mouvement significatif est détecté (pic d'accélération), il est compté comme une répétition.

**Algorithme de détection** :

1. **Mesure continue** : L'accéléromètre échantillonne à 50ms (20 Hz)
2. **Calcul de magnitude** : `magnitude = √(x² + y² + z²)`
3. **Détection de pic** :
   - Phase montante : magnitude augmente
   - Phase descendante : magnitude diminue après avoir dépassé le seuil
   - Pic détecté → +1 répétition
4. **Cooldown** : 500ms minimum entre deux répétitions pour éviter les doubles comptages

### Configuration

```typescript
const repDetection = useRepDetection(
  {
    threshold: 15, // Seuil en m/s² pour détecter un mouvement
    cooldownMs: 500, // Délai minimum entre deux répétitions
    sampleInterval: 50, // Fréquence d'échantillonnage en ms
  },
  onRepDetected,
); // Callback appelé à chaque répétition
```

## Utilisation

### Activation automatique

La détection s'active automatiquement en mode EMOM lors de la phase active :

```typescript
// Dans app/(tabs)/index.tsx
useFocusEffect(
  useCallback(() => {
    if (sessionType === "emom" && phase === "active") {
      repDetection.startListening(); // Démarre la détection
    } else {
      repDetection.stopListening(); // Arrête la détection
    }

    return () => {
      repDetection.stopListening(); // Cleanup à la fin
    };
  }, [sessionType, phase]),
);
```

### Indicateur visuel

En mode EMOM, l'interface affiche :

- **Compteur de répétitions** : Grand bouton circulaire affichant `currentReps / targetReps`
- **Indicateur de détection** :
  ```
  📱 Détection automatique active
  Bougez le téléphone pour compter
  ```

### Conseils d'utilisation

Pour une détection optimale :

1. **Position du téléphone** : Tenez le téléphone fermement pendant l'exercice
2. **Mouvement clair** : Effectuez des mouvements francs et complets
3. **Éviter les tremblements** : Les petits mouvements parasites sont filtrés par le seuil
4. **Ajustement du seuil** :
   - Exercices doux (yoga, étirements) : seuil ~10 m/s²
   - Exercices modérés (pompes, squats) : seuil ~15 m/s²
   - Exercices intenses (burpees, sauts) : seuil ~20 m/s²

## Architecture technique

### Hook principal : `useRepDetection`

**Fichier** : `hooks/sensors/use-rep-detection.ts`

**État retourné** :

```typescript
{
  totalReps: number;           // Nombre total de répétitions détectées
  lastRepTime: Date | null;    // Timestamp de la dernière répétition
  isListening: boolean;        // Capteur actif ou non
  currentMagnitude: number;    // Magnitude actuelle (debug)

  // Méthodes
  startListening: () => void;  // Démarre la détection
  stopListening: () => void;   // Arrête la détection
  resetReps: () => void;       // Remet le compteur à zéro
}
```

### Intégration dans le store

**Fichier** : `store/workout-store.ts`

**État EMOM** :

```typescript
interface WorkoutState {
  // ...autres états

  // EMOM specific
  emomIntervalSeconds: number;
  emomTotalRounds: number;
  emomCurrentRound: number;
  emomRoundStartTime: number | null;
  emomAutoRepDetection: boolean; // 🆕 Flag pour activer/désactiver
}
```

**Actions** :

```typescript
setEMOMAutoRepDetection: (enabled: boolean) => void;
```

### Tests

**Fichier** : `hooks/sensors/__tests__/use-rep-detection.test.ts`

**Couverture** :

- ✅ Initialisation de l'état
- ✅ Démarrage/arrêt du capteur
- ✅ Détection de pic au-dessus du seuil
- ✅ Filtrage des mouvements en-dessous du seuil
- ✅ Respect du cooldown entre répétitions
- ✅ Reset du compteur
- ✅ Gestion de l'indisponibilité du capteur

## Limitations & considérations

### Limitations techniques

1. **Capteur requis** : Nécessite un accéléromètre fonctionnel
   - Non disponible sur simulateur iOS
   - Non disponible sur navigateur web
   - Fonctionne uniquement sur appareil physique

2. **Précision variable** :
   - Dépend du type d'exercice
   - Sensible à la façon de tenir le téléphone
   - Peut nécessiter calibration du seuil

3. **Consommation** :
   - Échantillonnage à 20 Hz = consommation modérée de batterie
   - Désactivation automatique hors phase active

### Améliorations futures possibles

- **Calibration automatique** : Apprendre le seuil optimal par exercice
- **Patterns de mouvement** : Reconnaître des patterns spécifiques (pompe vs squat)
- **Machine Learning** : Classifier automatiquement le type d'exercice
- **Feedback visuel** : Animation lors de la détection d'une répétition
- **Feedback haptique** : Vibration lors de la détection

## Exemples d'utilisation

### Exercice simple (Pompes)

```typescript
// Configuration recommandée
threshold: 15 m/s²
cooldown: 500ms

// Utilisation :
// 1. Démarrer la séance EMOM
// 2. Le téléphone détecte automatiquement chaque pompe
// 3. Le compteur s'incrémente à chaque mouvement
```

### Exercice intense (Burpees)

```typescript
// Configuration recommandée
threshold: 20 m/s²  // Mouvements plus rapides
cooldown: 800ms     // Temps de récupération plus long

// Utilisation :
// - Les sauts sont bien détectés
// - Le cooldown évite les doubles comptages
```

### Mode manuel possible

L'utilisateur peut toujours appuyer manuellement sur le bouton pour incrémenter, même avec la détection automatique active. Les deux méthodes sont compatibles.

## Dépendances

```json
{
  "expo-sensors": "~14.0.3"
}
```

## Permissions

Aucune permission spéciale requise. L'accéléromètre est accessible sans autorisation utilisateur.
