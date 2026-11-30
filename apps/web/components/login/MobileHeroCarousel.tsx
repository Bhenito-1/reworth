"use client";

import { useEffect, useRef, type ComponentRef } from "react";
import { Avatar, Button, Carousel } from "antd";
import { EnvironmentOutlined, LeftOutlined, RightOutlined } from "@ant-design/icons";
import { brandPublic } from "../../lib/brand";
import { SLIDES } from "./loginContent";

type Props = {
  slide: number;
  onSlideChange: (index: number) => void;
  onPauseChange: (paused: boolean) => void;
  reducedMotion: boolean;
};

/**
 * Compact, swipeable hero for phones. Slide index lives in the parent so the
 * auto-advance timer and the desktop showcase stay in sync with it.
 */
export function MobileHeroCarousel({
  slide,
  onSlideChange,
  onPauseChange,
  reducedMotion,
}: Props) {
  const carouselRef = useRef<ComponentRef<typeof Carousel>>(null);
  const resumeTimer = useRef<number | null>(null);

  useEffect(() => {
    carouselRef.current?.goTo(slide, reducedMotion);
  }, [slide, reducedMotion]);

  useEffect(
    () => () => {
      if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    },
    [],
  );

  const pause = () => {
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    onPauseChange(true);
  };
  const resumeSoon = (delay = 3000) => {
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => onPauseChange(false), delay);
  };

  const goTo = (index: number) =>
    onSlideChange((index + SLIDES.length) % SLIDES.length);

  return (
    <section
      className="rw-mhero"
      aria-roledescription="carousel"
      aria-label="What you can do on ReWorth"
      onTouchStart={pause}
      onTouchEnd={() => resumeSoon()}
      onMouseEnter={pause}
      onMouseLeave={() => resumeSoon(0)}
      onFocus={pause}
      onBlur={() => resumeSoon()}
    >
      <div className="rw-mhero-tabs" role="tablist" aria-label="Marketplace modes">
        {SLIDES.map((item, index) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={index === slide}
            className={index === slide ? "is-active" : undefined}
            onClick={() => goTo(index)}
          >
            {item.icon}
            <span>
              {index + 1}. {item.label}
            </span>
          </button>
        ))}
      </div>

      <Carousel
        ref={carouselRef}
        effect="fade"
        dots={false}
        speed={reducedMotion ? 0 : 450}
        initialSlide={slide}
        beforeChange={(_, next) => {
          if (next !== slide) onSlideChange(next);
        }}
      >
        {SLIDES.map((item, index) => (
          <div key={item.key}>
            <article
              className="rw-mhero-slide"
              style={{ ["--rw-accent" as string]: item.accent }}
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${SLIDES.length}: ${item.label}`}
            >
              <div className="rw-mhero-media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image}
                  alt={item.imageAlt}
                  loading={index === 0 ? "eager" : "lazy"}
                  onError={(event) => {
                    event.currentTarget.src = brandPublic.onboarding;
                  }}
                />
                <div className="rw-mhero-shade" />

                <div className="rw-mhero-badges">
                  <span className="rw-mhero-chip is-strong">
                    <span className="rw-mhero-pulse" />
                    {item.mobile.badge}
                  </span>
                  <span className="rw-mhero-chip">
                    <EnvironmentOutlined />
                    {item.mobile.meetups}
                  </span>
                </div>

                <figure className="rw-mhero-quote">
                  <div className="rw-mhero-quote-head">
                    <Avatar.Group size={20}>
                      {item.mobile.avatars.map((a) => (
                        <Avatar
                          key={a.initials}
                          size={20}
                          style={{ background: a.color, fontSize: 9, fontWeight: 700 }}
                        >
                          {a.initials}
                        </Avatar>
                      ))}
                    </Avatar.Group>
                    <span>{item.mobile.circle}</span>
                  </div>
                  <blockquote>
                    “{item.mobile.quote}”
                    <cite> — {item.mobile.author}</cite>
                  </blockquote>
                </figure>
              </div>

              <div className="rw-mhero-copy">
                <span className="rw-mhero-kicker">{item.mobile.kicker}</span>
                <h2>{item.mobile.headline}</h2>
              </div>
            </article>
          </div>
        ))}
      </Carousel>

      <div className="rw-mhero-controls">
        <div className="rw-mhero-dots">
          {SLIDES.map((item, index) => (
            <button
              key={item.key}
              type="button"
              aria-label={`Show ${item.label} story`}
              aria-current={index === slide}
              className={index === slide ? "is-active" : undefined}
              onClick={() => goTo(index)}
            />
          ))}
        </div>
        <div className="rw-mhero-arrows">
          <Button
            shape="circle"
            size="small"
            aria-label="Previous story"
            icon={<LeftOutlined />}
            onClick={() => goTo(slide - 1)}
          />
          <Button
            shape="circle"
            size="small"
            aria-label="Next story"
            icon={<RightOutlined />}
            onClick={() => goTo(slide + 1)}
          />
        </div>
      </div>
    </section>
  );
}
