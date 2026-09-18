/**
 * Sensor.java — one physical traffic sensor installed on a road at a junction.
 * OOP: encapsulation (private fields + getters/setters).
 */
public class Sensor {
    private String sensorId;
    private String roadName;
    private String location;   // junction name
    private String status;     // ONLINE | OFFLINE | WARNING

    public Sensor(String sensorId, String roadName, String location, String status) {
        this.sensorId = sensorId;
        this.roadName = roadName;
        this.location = location;
        this.status = status;
    }

    public String getSensorId()  { return sensorId; }
    public String getRoadName()  { return roadName; }
    public String getLocation()  { return location; }
    public String getStatus()    { return status; }

    public void setRoadName(String roadName) { this.roadName = roadName; }
    public void setLocation(String location) { this.location = location; }
    public void setStatus(String status)     { this.status = status; }

    public boolean isReporting() {
        return !"OFFLINE".equalsIgnoreCase(status);
    }

    @Override
    public String toString() {
        return String.format("%-4s | %-16s | %-12s | %s", sensorId, roadName, location, status);
    }
}
