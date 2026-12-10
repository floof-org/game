
const MAX_SNOW_PARTICLES = 120;
const SNOW_DENSITY = 14000;

function random(min, max) {
    return min + Math.random() * (max - min);
}

function createSnowParticle(width, height, initial = false) {
    return {
        x: random(0, width),
        y: initial ? random(0, height) : random(-30, -5),
        radius: random(2.2, 3.7),
        speed: random(150, 200),
        drift: random(-12, 12),
        alpha: random(0.55, 0.9)
    };
}

export const ScreenEffects = {
    snow: {
        enabled: false,
        particles: [],
        width: 0,
        height: 0
    },

    setSnow(enabled) {
        this.snow.enabled = enabled;
    },

    update(deltaTime, width, height) {
        const snow = this.snow;

        if (!snow.enabled) return;

        if (snow.width !== width || snow.height !== height) {
            snow.width = width;
            snow.height = height;

            const amount = Math.min(
                MAX_SNOW_PARTICLES,
                Math.max(30, Math.floor(width * height / SNOW_DENSITY))
            );

            snow.particles = Array.from(
                { length: amount },
                () => createSnowParticle(width, height, true)
            );
        }

        deltaTime = Math.min(deltaTime, 0.05);

        for (const particle of snow.particles) {
            particle.y += particle.speed * deltaTime;
            particle.x += particle.drift * deltaTime;

            if (particle.y - particle.radius > height) {
                particle.x = random(0, width);
                particle.y = random(-30, -5);
                particle.radius = random(2.2, 3.7);
                particle.speed = random(150, 200);
                particle.drift = random(-12, 12);
                particle.alpha = random(0.55, 0.9);
            }

            if (particle.x < -10) particle.x = width + 10;
            else if (particle.x > width + 10) particle.x = -10;
        }
    },


    render(ctx) {
        const snow = this.snow;

        if (!snow.enabled || snow.particles.length === 0) return;

        ctx.save();

        ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
        ctx.shadowBlur = 2;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 1;

        for (const particle of snow.particles) {
            ctx.globalAlpha = particle.alpha;
            ctx.fillStyle = "#ffffff";

            ctx.beginPath();
            ctx.arc(
                particle.x,
                particle.y,
                particle.radius,
                0,
                Math.PI * 2
            );
            ctx.fill();
        }

        ctx.restore();
    }
};