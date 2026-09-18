/**
 * Road.java — an edge of the city graph: it connects two junctions and has a
 * distance (km) plus a weight (average travel minutes).
 */
public class Road {
    private final int roadId;
    private final String roadName;
    private final String startJunction;
    private final String endJunction;
    private final double distanceKm;
    private final int travelMinutes;

    public Road(int roadId, String roadName, String startJunction, String endJunction,
                double distanceKm, int travelMinutes) {
        this.roadId = roadId;
        this.roadName = roadName;
        this.startJunction = startJunction;
        this.endJunction = endJunction;
        this.distanceKm = distanceKm;
        this.travelMinutes = travelMinutes;
    }

    public int getRoadId()           { return roadId; }
    public String getRoadName()      { return roadName; }
    public String getStartJunction() { return startJunction; }
    public String getEndJunction()   { return endJunction; }
    public double getDistanceKm()    { return distanceKm; }
    public int getTravelMinutes()    { return travelMinutes; }

    @Override
    public String toString() {
        return String.format("%-16s %s -> %s  (%.1f km, %d min)",
                roadName, startJunction, endJunction, distanceKm, travelMinutes);
    }
}
