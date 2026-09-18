import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * TrafficReading.java — one reading produced by a sensor at a point in time.
 * The congestion level is computed by TrafficProcessor, never typed by hand.
 */
public class TrafficReading {
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private int readingId;
    private final String sensorId;
    private final String roadName;
    private final LocalDateTime readingTime;
    private final int vehicleCount;
    private final double averageSpeed;
    private final String congestionLevel;

    public TrafficReading(int readingId, String sensorId, String roadName,
                          LocalDateTime readingTime, int vehicleCount, double averageSpeed) {
        this.readingId = readingId;
        this.sensorId = sensorId;
        this.roadName = roadName;
        this.readingTime = readingTime;
        this.vehicleCount = vehicleCount;
        this.averageSpeed = averageSpeed;
        this.congestionLevel = TrafficProcessor.classifyCongestion(vehicleCount, averageSpeed);
    }

    public int getReadingId()            { return readingId; }
    public void setReadingId(int id)     { this.readingId = id; }
    public String getSensorId()          { return sensorId; }
    public String getRoadName()          { return roadName; }
    public LocalDateTime getReadingTime(){ return readingTime; }
    public int getVehicleCount()         { return vehicleCount; }
    public double getAverageSpeed()      { return averageSpeed; }
    public String getCongestionLevel()   { return congestionLevel; }
    public String getFormattedTime()     { return readingTime.format(FMT); }
    public int getHour()                 { return readingTime.getHour(); }

    @Override
    public String toString() {
        return String.format("%-4s | %-16s | %s | %4d vehicles | %5.1f km/h | %s",
                sensorId, roadName, getFormattedTime(), vehicleCount, averageSpeed, congestionLevel);
    }
}
