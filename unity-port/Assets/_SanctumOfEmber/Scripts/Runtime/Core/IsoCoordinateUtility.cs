using UnityEngine;

namespace SanctumOfEmber.Core
{
    /// <summary>
    /// 2:1 Isometric projection helper matching the web prototype (src/game/iso.ts: 96x48 tiles)
    /// and Unity 2D URP Isometric Tilemap Grid (Cell Size = 1.0 x 0.5, PPU = 96).
    ///
    /// Web logic uses Y-down grid coordinates (wx, wy). Unity uses Y-up world space:
    ///   unityX = (wx - wy) * 0.5f
    ///   unityY = -(wx + wy) * 0.25f
    /// </summary>
    public static class IsoCoordinateUtility
    {
        public const float CellWidth = 1.0f;
        public const float CellHeight = 0.5f;
        public const float HalfW = CellWidth * 0.5f;
        public const float HalfH = CellHeight * 0.5f;

        /// <summary>Converts 2D dungeon grid coordinates (wx, wy) to Unity 2D Isometric world position.</summary>
        public static Vector3 DungeonToUnityWorld(float wx, float wy, float zHeight = 0f)
        {
            float isoX = (wx - wy) * HalfW;
            float isoY = -(wx + wy) * HalfH + zHeight;
            return new Vector3(isoX, isoY, 0f);
        }

        /// <summary>Converts Unity 2D Isometric world position back to dungeon grid coordinates (wx, wy).</summary>
        public static Vector2 UnityWorldToDungeon(Vector3 worldPos)
        {
            float ix = worldPos.x;
            float iy = -worldPos.y;
            float wx = (ix / HalfW + iy / HalfH) * 0.5f;
            float wy = (iy / HalfH - ix / HalfW) * 0.5f;
            return new Vector2(wx, wy);
        }

        /// <summary>
        /// Computes Unity SpriteRenderer sorting order for Isometric Y-sorting
        /// (lower Unity Y = closer to camera = higher sortingOrder).
        /// </summary>
        public static int ComputeSortingOrder(Vector3 unityWorldPos, int layerBias = 0)
        {
            return Mathf.RoundToInt(-unityWorldPos.y * 100f) + layerBias;
        }
    }
}
